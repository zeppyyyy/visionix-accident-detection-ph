"""CNN model factory — EfficientNetB0 and MobileNetV2 transfer-learning classifiers.

Both architectures are built with a frozen pre-trained backbone for phase-1 training
and expose a `fine_tune(n_layers)` helper to unfreeze the top N layers for phase-2.

Binary classifier (sigmoid output, [0,1] = non-accident/accident probability).
"""
from __future__ import annotations

import logging
from pathlib import Path
from typing import Literal, Optional, Tuple

logger = logging.getLogger(__name__)

Backbone = Literal["efficientnet_b0", "efficientnet_b2", "mobilenet_v2", "resnet50v2"]


# ── Model factory ─────────────────────────────────────────────────────────────

def build_classifier(
    backbone: Backbone = "efficientnet_b0",
    input_shape: Tuple[int, int, int] = (224, 224, 3),
    dropout_rate: float = 0.35,
    dense_units: int = 256,
    l2_weight: float = 1e-4,
    freeze_base: bool = True,
) -> "tf.keras.Model":
    """Build a binary accident classifier with a pre-trained ImageNet backbone.

    Architecture::

        Input (H, W, 3) float32 [0, 1]
            ↓
        Backbone (pre-trained, frozen)
            ↓
        GlobalAveragePooling2D
            ↓
        Dense(dense_units, relu) + BatchNorm + Dropout
            ↓
        Dense(1, sigmoid)  → accident probability

    Args:
        backbone:     Backbone architecture slug.
        input_shape:  (H, W, C) — must match backbone minimum (224×224 for most).
        dropout_rate: Dropout probability after the dense layer.
        dense_units:  Neurons in the classification head.
        l2_weight:    L2 regularisation weight on the dense layer.
        freeze_base:  If True, freeze all backbone weights (phase-1 training).

    Returns:
        Compiled-ready (uncompiled) tf.keras.Model.
    """
    import tensorflow as tf
    from tensorflow import keras

    reg = keras.regularizers.l2(l2_weight)
    inputs = keras.Input(shape=input_shape, name="input_image")

    base = _build_base(backbone, input_shape, freeze_base)
    x = base(inputs, training=False)   # training=False keeps BN in inference mode when frozen

    x = keras.layers.GlobalAveragePooling2D(name="gap")(x)
    x = keras.layers.Dense(dense_units, kernel_regularizer=reg, name="fc1")(x)
    x = keras.layers.BatchNormalization(name="bn1")(x)
    x = keras.layers.Activation("relu", name="relu1")(x)
    x = keras.layers.Dropout(dropout_rate, name="dropout1")(x)
    outputs = keras.layers.Dense(1, activation="sigmoid", name="output")(x)

    model = keras.Model(inputs, outputs, name=f"accident_{backbone}")
    logger.info(
        "Built %s — total params: %s  trainable: %s",
        model.name,
        f"{model.count_params():,}",
        f"{sum(tf.size(w).numpy() for w in model.trainable_weights):,}",
    )
    return model


def fine_tune(model: "tf.keras.Model", n_layers: int = 20) -> None:
    """Unfreeze the top *n_layers* layers of the backbone for phase-2 fine-tuning.

    Call this after phase-1 training converges. Then recompile with a lower LR.

    Args:
        model:    The model returned by build_classifier.
        n_layers: Number of layers from the end of the backbone to unfreeze.
    """
    # Locate the backbone layer (always the second layer after Input)
    base = _find_base_layer(model)
    if base is None:
        logger.warning("Could not locate backbone layer — unfreezing entire model.")
        model.trainable = True
        return

    base.trainable = True
    # Freeze all except the last n_layers
    for layer in base.layers[:-n_layers]:
        layer.trainable = False

    trainable_count = sum(
        1 for layer in base.layers if layer.trainable
    )
    logger.info(
        "Fine-tuning: %d / %d backbone layers are now trainable.",
        trainable_count, len(base.layers),
    )


# ── Backbone builders ─────────────────────────────────────────────────────────

def _build_base(
    backbone: Backbone,
    input_shape: Tuple[int, int, int],
    freeze: bool,
) -> "tf.keras.Model":
    from tensorflow.keras import applications  # noqa: PLC0415

    kwargs = dict(
        include_top=False,
        weights="imagenet",
        input_shape=input_shape,
    )

    if backbone == "efficientnet_b0":
        base = applications.EfficientNetB0(**kwargs)
    elif backbone == "efficientnet_b2":
        base = applications.EfficientNetB2(**kwargs)
    elif backbone == "mobilenet_v2":
        base = applications.MobileNetV2(**kwargs)
    elif backbone == "resnet50v2":
        base = applications.ResNet50V2(**kwargs)
    else:
        raise ValueError(
            f"Unknown backbone '{backbone}'. "
            "Choose from: efficientnet_b0, efficientnet_b2, mobilenet_v2, resnet50v2"
        )

    base.trainable = not freeze
    return base


def _find_base_layer(model: "tf.keras.Model") -> Optional["tf.keras.Model"]:
    """Return the first non-Input sub-model (the backbone)."""
    from tensorflow import keras  # noqa: PLC0415

    for layer in model.layers:
        if isinstance(layer, keras.Model) and layer.name != model.name:
            return layer
    return None


# ── Preprocessing shim ────────────────────────────────────────────────────────

def preprocess_input_for_backbone(backbone: Backbone):
    """Return the correct backbone-specific preprocessing function.

    EfficientNet variants expect input in [0, 255] (they apply internal scaling).
    MobileNetV2 / ResNet expect [-1, 1].

    The data_loader already normalises to [0, 1]. This function converts to the
    format each backbone expects when called inside inference.

    Returns a callable: (float32 [0,1]) → backbone-specific float32 tensor.
    """
    import tensorflow as tf
    from tensorflow.keras import applications  # noqa: PLC0415

    if backbone in ("efficientnet_b0", "efficientnet_b2"):
        # EfficientNet's internal preprocess_input expects [0, 255]
        fn = applications.efficientnet.preprocess_input
        return lambda x: fn(x * 255.0)
    elif backbone == "mobilenet_v2":
        fn = applications.mobilenet_v2.preprocess_input
        return lambda x: fn(x * 255.0)
    elif backbone == "resnet50v2":
        fn = applications.resnet_v2.preprocess_input
        return lambda x: fn(x * 255.0)
    else:
        return lambda x: x   # passthrough for unknown


# ── SavedModel persistence helpers ────────────────────────────────────────────

def save_model(model: "tf.keras.Model", path: Path) -> None:
    path = Path(path)
    if not path.suffix:
        path = path.with_suffix(".keras")
    path.parent.mkdir(parents=True, exist_ok=True)
    model.save(str(path))
    logger.info("Model saved to %s", path)


def load_model(path: Path) -> "tf.keras.Model":
    import tensorflow as tf  # noqa: PLC0415

    path = Path(path)
    if not path.exists():
        raise FileNotFoundError(f"No model found at {path}")
    model = tf.keras.models.load_model(str(path))
    logger.info("Model loaded from %s", path)
    return model
