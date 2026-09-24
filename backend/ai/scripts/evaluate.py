"""Evaluate a trained model on a labelled dataset and produce diagnostic reports.

Usage (from backend/ directory)::

    # Evaluate the default checkpoint on a test split
    python -m ai.scripts.evaluate \\
        --model ai/checkpoints/accident_classifier_final \\
        --data-dir ai/data/accident-detection-from-cctv-footage

    # Evaluate with custom threshold
    python -m ai.scripts.evaluate --threshold 0.4 --model path/to/model

    # Evaluate a single image for a quick sanity check
    python -m ai.scripts.evaluate --image path/to/frame.jpg
"""
from __future__ import annotations

import argparse
import json
import logging
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

logger = logging.getLogger(__name__)


def parse_args(argv=None) -> argparse.Namespace:
    p = argparse.ArgumentParser(
        description="Evaluate the Visionix accident CNN classifier.",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    p.add_argument(
        "--model",
        type=Path,
        default=Path("ai/checkpoints/accident_classifier_final"),
        metavar="PATH",
        help="Path to TF SavedModel directory",
    )
    p.add_argument(
        "--data-dir",
        type=Path,
        default=None,
        metavar="PATH",
        help="Dataset root for full evaluation (produces confusion matrix / report)",
    )
    p.add_argument(
        "--image",
        type=Path,
        default=None,
        metavar="PATH",
        help="Single image for quick inference check",
    )
    p.add_argument("--threshold",  type=float, default=0.5)
    p.add_argument("--batch-size", type=int,   default=32)
    p.add_argument("--input-size", type=int,   default=224)
    p.add_argument(
        "--classes",
        nargs="+",
        default=["Non Accident", "Accident"],
        metavar="CLASS",
        help="Ordered class names (index = label)",
    )
    p.add_argument("--output-dir", type=Path, default=Path("ai/eval"))
    return p.parse_args(argv)


def main(argv=None) -> int:
    args = parse_args(argv)

    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)-8s %(name)s: %(message)s",
    )

    import tensorflow as tf  # noqa: PLC0415

    # ── Load model ────────────────────────────────────────────────────────────
    if not args.model.exists():
        logger.error("Model not found at %s", args.model)
        return 1

    logger.info("Loading model from %s …", args.model)
    model = tf.keras.models.load_model(str(args.model))

    # ── Single-image sanity check ─────────────────────────────────────────────
    if args.image:
        from ai.datasets.preprocessor import load_and_preprocess  # noqa: PLC0415
        img = load_and_preprocess(args.image, target_size=(args.input_size, args.input_size))
        if img is None:
            logger.error("Could not read image: %s", args.image)
            return 1
        prob = float(model(img[None], training=False).numpy()[0, 0])
        label = args.classes[1] if prob >= args.threshold else args.classes[0]
        print(f"\nImage: {args.image.name}")
        print(f"  Accident probability : {prob:.4f}")
        print(f"  Prediction           : {label}")
        print(f"  Threshold            : {args.threshold}")
        return 0

    # ── Full dataset evaluation ───────────────────────────────────────────────
    if args.data_dir is None:
        logger.error("Provide --data-dir for full evaluation or --image for single-image check.")
        return 1

    if not args.data_dir.exists():
        logger.error("Data dir not found: %s", args.data_dir)
        return 1

    from ai.datasets.downloader   import DatasetValidator  # noqa: PLC0415
    from ai.datasets.data_loader  import build_datasets    # noqa: PLC0415
    from ai.training.metrics      import evaluate_model    # noqa: PLC0415

    class_names = tuple(args.classes)
    class_dirs  = DatasetValidator.find_class_dirs(args.data_dir, list(class_names))

    _, _, test_ds, _ = build_datasets(
        class_dirs=class_dirs,
        class_names=class_names,
        input_size=(args.input_size, args.input_size),
        batch_size=args.batch_size,
        val_split=0.15,
        test_split=0.10,
        augment_fn=None,
        use_class_weights=False,
    )

    metrics = evaluate_model(
        model=model,
        test_ds=test_ds,
        class_names=class_names,
        output_dir=args.output_dir,
        threshold=args.threshold,
    )

    print("\n=== Evaluation Results ===")
    for k, v in metrics.items():
        print(f"  {k:<12} {v:.4f}")
    print(f"\nReports saved to: {args.output_dir.resolve()}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
