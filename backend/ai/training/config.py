"""Training configuration — all hyperparameters in one place, overridable via env vars."""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import Tuple


@dataclass
class TrainingConfig:
    # ── Paths ─────────────────────────────────────────────────────────────────
    dataset_dir:  Path = field(default_factory=lambda: Path("ai/data"))
    output_dir:   Path = field(default_factory=lambda: Path("ai/checkpoints"))
    log_dir:      Path = field(default_factory=lambda: Path("ai/logs"))
    export_dir:   Path = field(default_factory=lambda: Path("ai/exports"))

    # ── Architecture ──────────────────────────────────────────────────────────
    # Options: "efficientnet_b0" | "efficientnet_b2" | "mobilenet_v2" | "resnet50v2"
    backbone: str = "efficientnet_b0"
    input_size: Tuple[int, int] = (224, 224)
    dropout_rate: float = 0.35
    l2_weight: float = 1e-4
    # Number of fully-connected units after global pooling
    dense_units: int = 256

    # ── Dataset ───────────────────────────────────────────────────────────────
    # Primary: ckay16/accident-detection-from-cctv-footage
    # Secondary: wanderdust/car-accident-detection-image-data
    kaggle_dataset: str = "ckay16/accident-detection-from-cctv-footage"
    # Class directory names (accident first → positive label = 1)
    class_names: Tuple[str, ...] = ("Non Accident", "Accident")
    val_split:  float = 0.15
    test_split: float = 0.10

    # ── Training phase 1: frozen backbone ────────────────────────────────────
    batch_size:  int   = 32
    epochs:      int   = 30
    initial_lr:  float = 1e-3

    # ── Training phase 2: fine-tuning (unfreeze top N base layers) ───────────
    fine_tune_epochs:   int   = 20
    fine_tune_lr:       float = 5e-6
    fine_tune_layers:   int   = 20   # unfreeze last N layers of the backbone

    # ── Regularisation / stopping ─────────────────────────────────────────────
    patience:         int = 8    # EarlyStopping patience
    lr_reduce_factor: float = 0.3
    lr_reduce_patience: int = 4
    min_lr:           float = 1e-7

    # ── Class imbalance ───────────────────────────────────────────────────────
    use_class_weights: bool = True

    # ── Augmentation ──────────────────────────────────────────────────────────
    augment_train: bool = True
    # Philippine conditions: heavier rain/brightness augmentation
    rain_probability:       float = 0.25
    brightness_delta:       float = 0.25
    contrast_range:         Tuple[float, float] = (0.75, 1.25)
    saturation_range:       Tuple[float, float] = (0.7, 1.3)
    rotation_factor:        float = 0.08   # ±8% of 360° ≈ ±29°
    zoom_range:             Tuple[float, float] = (0.85, 1.15)

    # ── Hardware ──────────────────────────────────────────────────────────────
    mixed_precision: bool = True   # fp16 on GPU; auto-disabled on CPU
    prefetch_buffer: int  = 4

    # ── Misc ──────────────────────────────────────────────────────────────────
    seed: int = 42
    verbose: int = 1

    # ─────────────────────────────────────────────────────────────────────────

    @classmethod
    def from_env(cls) -> "TrainingConfig":
        """Override defaults with environment variables (CI / Docker friendly)."""
        cfg = cls()
        _s = os.getenv

        if v := _s("TRAIN_BACKBONE"):         cfg.backbone         = v
        if v := _s("TRAIN_BATCH_SIZE"):       cfg.batch_size       = int(v)
        if v := _s("TRAIN_EPOCHS"):           cfg.epochs           = int(v)
        if v := _s("TRAIN_LR"):               cfg.initial_lr       = float(v)
        if v := _s("TRAIN_FINE_TUNE_LR"):     cfg.fine_tune_lr     = float(v)
        if v := _s("TRAIN_PATIENCE"):         cfg.patience         = int(v)
        if v := _s("TRAIN_DATASET_DIR"):      cfg.dataset_dir      = Path(v)
        if v := _s("TRAIN_OUTPUT_DIR"):       cfg.output_dir       = Path(v)
        if v := _s("TRAIN_LOG_DIR"):          cfg.log_dir          = Path(v)
        if v := _s("TRAIN_EXPORT_DIR"):       cfg.export_dir       = Path(v)
        if v := _s("TRAIN_KAGGLE_DATASET"):   cfg.kaggle_dataset   = v
        if v := _s("TRAIN_MIXED_PRECISION"):  cfg.mixed_precision  = v.lower() == "true"
        if v := _s("TRAIN_SEED"):             cfg.seed             = int(v)

        return cfg

    def makedirs(self) -> None:
        """Create all required directories."""
        for d in (self.dataset_dir, self.output_dir, self.log_dir, self.export_dir):
            d.mkdir(parents=True, exist_ok=True)

    def __post_init__(self) -> None:
        # Coerce Path strings in case they were passed as str
        self.dataset_dir = Path(self.dataset_dir)
        self.output_dir  = Path(self.output_dir)
        self.log_dir     = Path(self.log_dir)
        self.export_dir  = Path(self.export_dir)
