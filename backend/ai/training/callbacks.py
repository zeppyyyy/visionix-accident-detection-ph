"""Training callbacks — checkpoint, early stopping, LR scheduling, structured logging."""
from __future__ import annotations

import logging
import time
from pathlib import Path
from typing import Optional

logger = logging.getLogger(__name__)


def build_callbacks(
    checkpoint_dir: Path,
    log_dir: Optional[Path] = None,
    *,
    monitor: str = "val_loss",
    patience: int = 8,
    lr_reduce_factor: float = 0.3,
    lr_reduce_patience: int = 4,
    min_lr: float = 1e-7,
    enable_tensorboard: bool = True,
    model_name: str = "accident_classifier",
) -> list:
    """Return the standard callback list for accident classifier training.

    Callbacks:
    - ModelCheckpoint:   saves best weights by monitor metric.
    - EarlyStopping:     stops when monitor stops improving.
    - ReduceLROnPlateau: backs off LR on plateau.
    - epoch_logger:      structured per-epoch logging.
    - TensorBoard:       optional.
    """
    from tensorflow import keras  # noqa: PLC0415

    checkpoint_dir = Path(checkpoint_dir)
    checkpoint_dir.mkdir(parents=True, exist_ok=True)

    ckpt_path = checkpoint_dir / f"{model_name}_best.keras"
    mode = "min" if "loss" in monitor else "max"

    cbs: list = [
        keras.callbacks.ModelCheckpoint(
            filepath=str(ckpt_path),
            monitor=monitor,
            save_best_only=True,
            mode=mode,
            verbose=1,
        ),
        keras.callbacks.EarlyStopping(
            monitor=monitor,
            patience=patience,
            mode=mode,
            restore_best_weights=True,
            verbose=1,
        ),
        keras.callbacks.ReduceLROnPlateau(
            monitor=monitor,
            factor=lr_reduce_factor,
            patience=lr_reduce_patience,
            min_lr=min_lr,
            mode=mode,
            verbose=1,
        ),
        make_epoch_logger(model_name),
    ]

    if enable_tensorboard and log_dir is not None:
        log_dir = Path(log_dir)
        log_dir.mkdir(parents=True, exist_ok=True)
        cbs.append(
            keras.callbacks.TensorBoard(
                log_dir=str(log_dir),
                histogram_freq=0,
                write_graph=False,
                update_freq="epoch",
            )
        )

    return cbs


def make_epoch_logger(model_name: str = "model"):
    """Return a keras.callbacks.Callback that logs each epoch via Python logging."""
    from tensorflow import keras  # noqa: PLC0415

    _start: list[float] = [0.0]   # mutable ref captured by closure
    _name = model_name

    class _EpochLoggerCB(keras.callbacks.Callback):
        def on_train_begin(self, logs=None):
            logger.info("[%s] Training started.", _name)

        def on_train_end(self, logs=None):
            logger.info("[%s] Training finished.", _name)

        def on_epoch_begin(self, epoch, logs=None):
            _start[0] = time.monotonic()

        def on_epoch_end(self, epoch, logs=None):
            elapsed = time.monotonic() - _start[0]
            parts   = [f"epoch={epoch + 1:03d}", f"time={elapsed:.1f}s"]
            for k, v in sorted((logs or {}).items()):
                parts.append(f"{k}={v:.4f}")
            logger.info("[%s] %s", _name, "  ".join(parts))

    return _EpochLoggerCB()
