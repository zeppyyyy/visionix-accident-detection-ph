"""SageMaker Training Job entry point: evaluate + fine-tune the accident
classifier on Visionix's own human-reviewed events.

Expects, under the "training" input channel (SM_CHANNEL_TRAINING):
    model/weights.npz   -- shipped checkpoint's weights, exported via
                           get_weights() (positional arr_0..arr_N), NOT a
                           saved model file -- avoids both the Keras-3-vs-2
                           model-config incompatibility AND the smdebug/
                           protobuf break caused by pip-upgrading TensorFlow
                           inside this container (both tried and failed; see
                           git history of this file / launch_sagemaker_finetune.py)
    data/pos/*.jpg      -- real confirmed/dispatched accident crops
    data/neg/*.jpg      -- real rejected (false-positive) crops

Runs stratified k-fold cross-validation comparing:
    baseline   -- the shipped checkpoint, untouched
    production -- fine_tune() as currently shipped: only the final Dense
                  layer unfrozen, lr=5e-6 (mirrors
                  app/services/learning/online_learner.py's live config)
    aggressive -- the whole classification head unfrozen (fc1+bn1+relu1+
                  dropout1+output), lr=1e-4, more epochs -- a probe for
                  whether the real data carries more signal than the
                  production config can extract in one pass

Then fine-tunes one final model on ALL labelled data (aggressive config) and
saves it to SM_MODEL_DIR so the job produces a real, inspectable artifact --
NOT auto-promoted to production; that is a separate, human-reviewed step.
"""
import json
import os
from pathlib import Path

import numpy as np
import tensorflow as tf
from PIL import Image
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import StratifiedKFold

INPUT_SIZE = (224, 224)


def load_images(channel_dir: Path):
    xs, ys = [], []
    for label, sub in ((1, "pos"), (0, "neg")):
        for f in sorted((channel_dir / "data" / sub).glob("*.jpg")):
            img = Image.open(f).convert("RGB").resize((INPUT_SIZE[1], INPUT_SIZE[0]))
            xs.append(np.asarray(img, dtype=np.float32) / 255.0)
            ys.append(label)
    return np.stack(xs).astype(np.float32), np.array(ys, dtype=np.float32)


def build_fresh_architecture():
    """Must match ai/models/accident_cnn.py's build_classifier(backbone='mobilenet_v2',
    dense_units=256) layer-for-layer -- verified locally (268/268 weight shapes match
    the shipped checkpoint). weights=None since set_weights() overwrites everything."""
    from tensorflow import keras
    from tensorflow.keras import applications

    inputs = keras.Input(shape=(224, 224, 3), name="input_image")
    base = applications.MobileNetV2(include_top=False, weights=None, input_shape=(224, 224, 3))
    base.trainable = False
    x = base(inputs, training=False)
    x = keras.layers.GlobalAveragePooling2D(name="gap")(x)
    x = keras.layers.Dense(256, name="fc1")(x)
    x = keras.layers.BatchNormalization(name="bn1")(x)
    x = keras.layers.Activation("relu", name="relu1")(x)
    x = keras.layers.Dropout(0.35, name="dropout1")(x)
    outputs = keras.layers.Dense(1, activation="sigmoid", name="output")(x)
    return keras.Model(inputs, outputs)


def fresh_model(weights_npz: Path):
    tf.keras.backend.clear_session()
    model = build_fresh_architecture()
    loaded = np.load(str(weights_npz))
    model.set_weights([loaded[f"arr_{i}"] for i in range(len(loaded.files))])
    return model


def fine_tune(model, xs, ys, epochs, lr, unfreeze_last, batch_size):
    for layer in model.layers[:-unfreeze_last]:
        layer.trainable = False
    for layer in model.layers[-unfreeze_last:]:
        layer.trainable = True
    model.compile(optimizer=tf.keras.optimizers.Adam(learning_rate=lr), loss="binary_crossentropy")
    model.fit(xs, ys, epochs=epochs, batch_size=min(batch_size, len(xs)), verbose=0)
    for layer in model.layers:
        layer.trainable = True
    return model


def main():
    channel_dir = Path(os.environ.get("SM_CHANNEL_TRAINING", "/opt/ml/input/data/training"))
    model_out_dir = Path(os.environ.get("SM_MODEL_DIR", "/opt/ml/model"))
    base_weights = channel_dir / "model" / "weights.npz"

    X, y = load_images(channel_dir)
    n_pos = int(y.sum())
    print(f"loaded {len(y)} samples: positives={n_pos} negatives={len(y) - n_pos}")

    k = min(4, n_pos) if n_pos >= 2 else 2
    skf = StratifiedKFold(n_splits=k, shuffle=True, random_state=0)

    baseline_scores, prod_scores, agg_scores, held_out_labels = [], [], [], []

    for fold, (train_idx, val_idx) in enumerate(skf.split(X, y)):
        X_train, y_train = X[train_idx], y[train_idx]
        X_val, y_val = X[val_idx], y[val_idx]

        base = fresh_model(base_weights)
        base_pred = base(tf.constant(X_val), training=False).numpy()[:, 0]
        del base

        prod = fresh_model(base_weights)
        fine_tune(prod, X_train, y_train, epochs=3, lr=5e-6, unfreeze_last=3, batch_size=16)
        prod_pred = prod(tf.constant(X_val), training=False).numpy()[:, 0]
        del prod

        agg = fresh_model(base_weights)
        fine_tune(agg, X_train, y_train, epochs=20, lr=1e-4, unfreeze_last=5, batch_size=16)
        agg_pred = agg(tf.constant(X_val), training=False).numpy()[:, 0]
        del agg

        print(f"fold {fold}: val n={len(val_idx)} (pos={int(y_val.sum())}) "
              f"base_mean={base_pred.mean():.3f} prod_mean={prod_pred.mean():.3f} agg_mean={agg_pred.mean():.3f}")

        baseline_scores.append(base_pred)
        prod_scores.append(prod_pred)
        agg_scores.append(agg_pred)
        held_out_labels.append(y_val)

    y_all = np.concatenate(held_out_labels)
    base_all = np.concatenate(baseline_scores)
    prod_all = np.concatenate(prod_scores)
    agg_all = np.concatenate(agg_scores)

    results = {
        "n_samples": int(len(y)),
        "n_positive": n_pos,
        "n_negative": int(len(y) - n_pos),
        "k_folds": k,
        "baseline_auc": float(roc_auc_score(y_all, base_all)),
        "production_finetune_auc": float(roc_auc_score(y_all, prod_all)),
        "aggressive_finetune_auc": float(roc_auc_score(y_all, agg_all)),
    }
    print("\n=== pooled held-out results ===")
    print(json.dumps(results, indent=2))

    # Final artifact: fine-tune once more on ALL labelled data (aggressive
    # config) and save it. This is an inspectable candidate, not an
    # auto-promoted production model.
    final_model = fresh_model(base_weights)
    fine_tune(final_model, X, y, epochs=20, lr=1e-4, unfreeze_last=5, batch_size=16)

    model_out_dir.mkdir(parents=True, exist_ok=True)
    np.savez(str(model_out_dir / "accident_classifier_finetuned_weights.npz"), *final_model.get_weights())
    with open(model_out_dir / "results.json", "w") as f:
        json.dump(results, f, indent=2)

    print(f"\nSaved fine-tuned model + results.json to {model_out_dir}")


if __name__ == "__main__":
    main()
