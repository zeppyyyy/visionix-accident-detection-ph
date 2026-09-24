"""CLI training entry point.

Usage (from backend/ directory)::

    # Download dataset and train
    python -m ai.scripts.train \\
        --kaggle-user YOUR_USERNAME \\
        --kaggle-key  YOUR_API_KEY \\
        --dataset     ckay16/accident-detection-from-cctv-footage \\
        --backbone    efficientnet_b0 \\
        --epochs      30 \\
        --batch-size  32

    # Train on pre-downloaded data
    python -m ai.scripts.train --data-dir ai/data/accident-detection-from-cctv-footage

    # Quick smoke test (2 epochs)
    python -m ai.scripts.train --epochs 2 --fine-tune-epochs 1 --data-dir path/to/data
"""
from __future__ import annotations

import argparse
import logging
import sys
from pathlib import Path

# Ensure backend/ is importable when running as __main__
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

logger = logging.getLogger(__name__)


def parse_args(argv=None) -> argparse.Namespace:
    p = argparse.ArgumentParser(
        description="Train the Visionix accident CNN classifier.",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )

    # Dataset
    dg = p.add_argument_group("Dataset")
    dg.add_argument("--kaggle-user",  metavar="USERNAME", help="Kaggle username")
    dg.add_argument("--kaggle-key",   metavar="API_KEY",  help="Kaggle API key")
    dg.add_argument(
        "--dataset",
        default="ckay16/accident-detection-from-cctv-footage",
        metavar="OWNER/SLUG",
        help="Kaggle dataset slug",
    )
    dg.add_argument(
        "--data-dir",
        type=Path,
        default=None,
        metavar="PATH",
        help="Path to pre-extracted dataset root (skips Kaggle download)",
    )
    dg.add_argument(
        "--raw-dir",
        type=Path,
        default=Path("ai/data/raw"),
        metavar="PATH",
        help="Download destination for Kaggle zip files",
    )

    # Model
    mg = p.add_argument_group("Model")
    mg.add_argument(
        "--backbone",
        default="efficientnet_b0",
        choices=["efficientnet_b0", "efficientnet_b2", "mobilenet_v2", "resnet50v2"],
    )
    mg.add_argument("--input-size",   type=int, default=224, metavar="PX",
                    help="Square input resolution (e.g. 224 → 224×224)")
    mg.add_argument("--dropout",      type=float, default=0.35)
    mg.add_argument("--dense-units",  type=int, default=256)
    mg.add_argument("--l2-weight",    type=float, default=1e-4)

    # Training
    tg = p.add_argument_group("Training")
    tg.add_argument("--batch-size",         type=int,   default=32)
    tg.add_argument("--epochs",             type=int,   default=30)
    tg.add_argument("--lr",                 type=float, default=1e-3)
    tg.add_argument("--fine-tune-epochs",   type=int,   default=20)
    tg.add_argument("--fine-tune-lr",       type=float, default=5e-6)
    tg.add_argument("--fine-tune-layers",   type=int,   default=20)
    tg.add_argument("--patience",           type=int,   default=8)
    tg.add_argument("--no-augment",         action="store_true")
    tg.add_argument("--no-class-weights",   action="store_true")
    tg.add_argument("--no-mixed-precision", action="store_true")
    tg.add_argument("--seed",               type=int,   default=42)

    # Output
    og = p.add_argument_group("Output")
    og.add_argument("--output-dir", type=Path, default=Path("ai/checkpoints"))
    og.add_argument("--log-dir",    type=Path, default=Path("ai/logs"))
    og.add_argument("--export-dir", type=Path, default=Path("ai/exports"))

    return p.parse_args(argv)


def main(argv=None) -> int:
    args = parse_args(argv)

    from ai.training.config   import TrainingConfig       # noqa: PLC0415
    from ai.training.trainer  import AccidentClassifierTrainer  # noqa: PLC0415
    from ai.datasets.downloader import KaggleDownloader, DatasetValidator  # noqa: PLC0415

    # Build config from CLI args
    cfg = TrainingConfig(
        backbone          = args.backbone,
        input_size        = (args.input_size, args.input_size),
        dropout_rate      = args.dropout,
        dense_units       = args.dense_units,
        l2_weight         = args.l2_weight,
        batch_size        = args.batch_size,
        epochs            = args.epochs,
        initial_lr        = args.lr,
        fine_tune_epochs  = args.fine_tune_epochs,
        fine_tune_lr      = args.fine_tune_lr,
        fine_tune_layers  = args.fine_tune_layers,
        patience          = args.patience,
        augment_train     = not args.no_augment,
        use_class_weights = not args.no_class_weights,
        mixed_precision   = not args.no_mixed_precision,
        seed              = args.seed,
        output_dir        = args.output_dir,
        log_dir           = args.log_dir,
        export_dir        = args.export_dir,
    )

    # ── Dataset resolution ────────────────────────────────────────────────────
    if args.data_dir:
        dataset_root = Path(args.data_dir)
        if not dataset_root.exists():
            logger.error("--data-dir path does not exist: %s", dataset_root)
            return 1
    else:
        if not (args.kaggle_user and args.kaggle_key):
            logger.error(
                "Either --data-dir or both --kaggle-user and --kaggle-key must be provided.\n"
                "Get your API key at https://www.kaggle.com/account"
            )
            return 1
        dl = KaggleDownloader(args.raw_dir)
        dataset_root = dl.download(
            args.dataset,
            username=args.kaggle_user,
            key=args.kaggle_key,
        )

    # ── Class directory discovery ─────────────────────────────────────────────
    class_names = cfg.class_names
    class_dirs  = DatasetValidator.find_class_dirs(dataset_root, list(class_names))
    DatasetValidator.report(class_dirs)

    # ── Train ─────────────────────────────────────────────────────────────────
    trainer = AccidentClassifierTrainer(cfg)
    model, history = trainer.run(class_dirs, class_names)

    logger.info("Training complete. Model saved to %s", cfg.output_dir)
    return 0


if __name__ == "__main__":
    sys.exit(main())
