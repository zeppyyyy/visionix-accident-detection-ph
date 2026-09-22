"""Two-phase training orchestrator: frozen backbone → selective fine-tuning."""
from __future__ import annotations

import logging
import time
from pathlib import Path
from typing import Dict, Optional, Tuple

from .config import TrainingConfig

logger = logging.getLogger(__name__)


class AccidentClassifierTrainer:
    """End-to-end training pipeline for the accident CNN classifier.

    Phase 1 — frozen backbone:
        Only the classification head is trained. Converges quickly (5–15 epochs).

    Phase 2 — fine-tuning:
        Top N backbone layers are unfrozen and trained with a much lower LR.
        Squeezes out the last accuracy points from the pre-trained features.

    Usage::

        config = TrainingConfig.from_env()
        trainer = AccidentClassifierTrainer(config)
        model, history = trainer.run(class_dirs, class_names)
    """

    def __init__(self, config: TrainingConfig) -> None:
        self.cfg = config
        config.makedirs()
        _configure_logging(config.log_dir)
        _configure_gpu(config.mixed_precision)

    # ── Public API ────────────────────────────────────────────────────────────

    def run(
        self,
        class_dirs: Dict[str, Path],
        class_names: Tuple[str, ...],
    ) -> Tuple["tf.keras.Model", dict]:
        """Full two-phase training run.

        Args:
            class_dirs:  {class_name: directory_path} mapping from DatasetValidator.
            class_names: Ordered class tuple (must match TrainingConfig.class_names).

        Returns:
            (best_model, combined_history_dict)
        """
        import tensorflow as tf

        tf.random.set_seed(self.cfg.seed)

        # ── Data ──────────────────────────────────────────────────────────────
        from ..datasets.augmentation import build_augmentation_pipeline  # noqa: PLC0415
        from ..datasets.data_loader   import build_datasets               # noqa: PLC0415

        augment_fn = (
            build_augmentation_pipeline(
                input_size=self.cfg.input_size,
                brightness_delta=self.cfg.brightness_delta,
                contrast_range=self.cfg.contrast_range,
                saturation_range=self.cfg.saturation_range,
                rotation_factor=self.cfg.rotation_factor,
                zoom_range=self.cfg.zoom_range,
                rain_probability=self.cfg.rain_probability,
                seed=self.cfg.seed,
            )
            if self.cfg.augment_train else None
        )

        logger.info("Building datasets from %s …", self.cfg.dataset_dir)
        train_ds, val_ds, test_ds, class_weights = build_datasets(
            class_dirs=class_dirs,
            class_names=class_names,
            input_size=self.cfg.input_size,
            batch_size=self.cfg.batch_size,
            val_split=self.cfg.val_split,
            test_split=self.cfg.test_split,
            augment_fn=augment_fn,
            use_class_weights=self.cfg.use_class_weights,
            prefetch_buffer=self.cfg.prefetch_buffer,
            seed=self.cfg.seed,
        )

        # ── Model ─────────────────────────────────────────────────────────────
        from ..models.accident_cnn import build_classifier, fine_tune, save_model  # noqa: PLC0415

        model = build_classifier(
            backbone=self.cfg.backbone,
            input_shape=(*self.cfg.input_size, 3),
            dropout_rate=self.cfg.dropout_rate,
            dense_units=self.cfg.dense_units,
            l2_weight=self.cfg.l2_weight,
            freeze_base=True,
        )

        # ── Phase 1: head-only training ───────────────────────────────────────
        logger.info("=== Phase 1: training classification head (backbone frozen) ===")
        model = self._compile(model, lr=self.cfg.initial_lr)
        h1 = self._fit(
            model, train_ds, val_ds,
            epochs=self.cfg.epochs,
            class_weights=class_weights if self.cfg.use_class_weights else None,
            phase="phase1",
        )

        # ── Phase 2: fine-tuning ──────────────────────────────────────────────
        logger.info("=== Phase 2: fine-tuning top %d backbone layers ===", self.cfg.fine_tune_layers)
        fine_tune(model, n_layers=self.cfg.fine_tune_layers)
        model = self._compile(model, lr=self.cfg.fine_tune_lr)
        h2 = self._fit(
            model, train_ds, val_ds,
            epochs=self.cfg.fine_tune_epochs,
            class_weights=class_weights if self.cfg.use_class_weights else None,
            phase="phase2",
        )

        # ── Evaluation on test set ────────────────────────────────────────────
        logger.info("=== Evaluating on held-out test set ===")
        from ..training.metrics import evaluate_model, plot_training_history  # noqa: PLC0415

        combined_history = _merge_histories(h1.history, h2.history)
        plot_training_history(h1, self.cfg.output_dir)

        metrics = evaluate_model(
            model, test_ds, class_names,
            output_dir=self.cfg.output_dir,
        )

        # ── Persist final model ───────────────────────────────────────────────
        final_path = self.cfg.output_dir / "accident_classifier_final.keras"
        save_model(model, final_path)
        logger.info("Final model written to %s", final_path)
        logger.info(
            "Test results — acc=%.4f  f1=%.4f  auc=%.4f",
            metrics["accuracy"], metrics["f1"], metrics["auc"],
        )

        return model, combined_history

    # ── Internals ─────────────────────────────────────────────────────────────

    def _compile(self, model: "tf.keras.Model", lr: float) -> "tf.keras.Model":
        import tensorflow as tf

        model.compile(
            optimizer=tf.keras.optimizers.Adam(learning_rate=lr),
            loss=tf.keras.losses.BinaryFocalCrossentropy(
                apply_class_balancing=False,
                alpha=0.25,
                gamma=2.0,
            ),
            metrics=[
                tf.keras.metrics.BinaryAccuracy(name="binary_accuracy", threshold=0.5),
                tf.keras.metrics.Precision(name="precision", thresholds=0.5),
                tf.keras.metrics.Recall(name="recall",    thresholds=0.5),
                tf.keras.metrics.AUC(name="auc"),
            ],
        )
        return model

    def _fit(
        self,
        model: "tf.keras.Model",
        train_ds: "tf.data.Dataset",
        val_ds:   "tf.data.Dataset",
        epochs: int,
        class_weights: Optional[Dict[int, float]],
        phase: str,
    ) -> "tf.keras.callbacks.History":
        from .callbacks import build_callbacks  # noqa: PLC0415

        callbacks = build_callbacks(
            checkpoint_dir=self.cfg.output_dir,
            log_dir=self.cfg.log_dir / phase,
            monitor="val_loss",
            patience=self.cfg.patience,
            lr_reduce_factor=self.cfg.lr_reduce_factor,
            lr_reduce_patience=self.cfg.lr_reduce_patience,
            min_lr=self.cfg.min_lr,
            enable_tensorboard=True,
            model_name=f"accident_{self.cfg.backbone}_{phase}",
        )

        t0 = time.monotonic()
        history = model.fit(
            train_ds,
            validation_data=val_ds,
            epochs=epochs,
            callbacks=callbacks,
            class_weight=class_weights,
            verbose=self.cfg.verbose,
        )
        elapsed = time.monotonic() - t0
        logger.info("Phase %s completed in %.1f s.", phase, elapsed)
        return history


# ── Utilities ─────────────────────────────────────────────────────────────────

def _merge_histories(h1: dict, h2: dict) -> dict:
    """Concatenate two history dicts (phase1 + phase2) for unified plotting."""
    merged: dict = {}
    for key in h1:
        merged[key] = h1[key] + h2.get(key, [])
    return merged


def _configure_logging(log_dir: Path) -> None:
    log_dir.mkdir(parents=True, exist_ok=True)
    log_file = log_dir / "training.log"
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)-8s %(name)s: %(message)s",
        handlers=[
            logging.StreamHandler(),
            logging.FileHandler(log_file),
        ],
        force=True,
    )


def _configure_gpu(mixed_precision: bool) -> None:
    import tensorflow as tf

    gpus = tf.config.list_physical_devices("GPU")
    if gpus:
        for gpu in gpus:
            tf.config.experimental.set_memory_growth(gpu, True)
        logger.info("GPU(s) available: %s", [g.name for g in gpus])

        if mixed_precision:
            try:
                tf.keras.mixed_precision.set_global_policy("mixed_float16")
                logger.info("Mixed precision (fp16) enabled.")
            except Exception as exc:  # noqa: BLE001
                logger.warning("Could not enable mixed precision: %s", exc)
    else:
        logger.warning("No GPU detected — training on CPU (will be slow).")
