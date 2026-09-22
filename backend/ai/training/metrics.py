"""Model evaluation — classification report, confusion matrix, ROC/AUC, saved plots."""
from __future__ import annotations

import logging
from pathlib import Path
from typing import Dict, Optional, Tuple

import numpy as np

logger = logging.getLogger(__name__)


# ── Main evaluation entry point ───────────────────────────────────────────────

def evaluate_model(
    model: "tf.keras.Model",
    test_ds: "tf.data.Dataset",
    class_names: Tuple[str, ...],
    output_dir: Path,
    *,
    threshold: float = 0.5,
) -> Dict[str, float]:
    """Run full evaluation on test_ds and save diagnostic plots.

    Args:
        model:       Trained Keras model.
        test_ds:     Batched test dataset yielding (images, labels).
        class_names: Ordered class names (index = label).
        output_dir:  Directory to write plots and text reports.
        threshold:   Classification threshold for binary decision.

    Returns:
        Dict with scalar metric values: accuracy, precision, recall, f1, auc.
    """
    import tensorflow as tf
    from sklearn.metrics import (  # type: ignore
        classification_report,
        confusion_matrix,
        roc_auc_score,
        roc_curve,
    )

    output_dir = Path(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    # Collect predictions
    y_true_all: list[int] = []
    y_prob_all: list[float] = []

    for images, labels in test_ds:
        probs = model(images, training=False).numpy().flatten()
        y_prob_all.extend(probs.tolist())
        y_true_all.extend(labels.numpy().tolist())

    y_true = np.array(y_true_all, dtype=np.int32)
    y_prob = np.array(y_prob_all, dtype=np.float32)
    y_pred = (y_prob >= threshold).astype(np.int32)

    # ── Classification report ─────────────────────────────────────────────────
    report = classification_report(
        y_true, y_pred, target_names=list(class_names), digits=4
    )
    logger.info("Classification report:\n%s", report)
    (output_dir / "classification_report.txt").write_text(report)

    # ── Confusion matrix ──────────────────────────────────────────────────────
    cm = confusion_matrix(y_true, y_pred)
    _plot_confusion_matrix(cm, class_names, output_dir / "confusion_matrix.png")

    # ── ROC / AUC ─────────────────────────────────────────────────────────────
    auc = float(roc_auc_score(y_true, y_prob))
    fpr, tpr, _ = roc_curve(y_true, y_prob)
    _plot_roc(fpr, tpr, auc, output_dir / "roc_curve.png")

    # ── Scalar summary ────────────────────────────────────────────────────────
    from sklearn.metrics import f1_score, precision_score, recall_score  # type: ignore

    metrics: Dict[str, float] = {
        "accuracy":  float(np.mean(y_pred == y_true)),
        "precision": float(precision_score(y_true, y_pred, zero_division=0)),
        "recall":    float(recall_score(y_true, y_pred, zero_division=0)),
        "f1":        float(f1_score(y_true, y_pred, zero_division=0)),
        "auc":       auc,
    }

    logger.info(
        "Test metrics — acc=%.4f  prec=%.4f  rec=%.4f  f1=%.4f  auc=%.4f",
        metrics["accuracy"], metrics["precision"], metrics["recall"],
        metrics["f1"], metrics["auc"],
    )

    # Persist scalar metrics
    import json  # noqa: PLC0415
    (output_dir / "metrics.json").write_text(json.dumps(metrics, indent=2))

    return metrics


def plot_training_history(
    history: "tf.keras.callbacks.History",
    output_dir: Path,
) -> None:
    """Save loss and accuracy curves from a Keras History object."""
    output_dir = Path(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    import matplotlib  # noqa: PLC0415
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt  # noqa: PLC0415

    h = history.history
    epochs = range(1, len(h["loss"]) + 1)

    fig, axes = plt.subplots(1, 2, figsize=(12, 4))

    # Loss
    axes[0].plot(epochs, h["loss"],     label="Train loss",    color="#2d6a9f")
    axes[0].plot(epochs, h["val_loss"], label="Val loss",      color="#e07b39", linestyle="--")
    axes[0].set_title("Loss")
    axes[0].set_xlabel("Epoch")
    axes[0].legend()
    axes[0].grid(alpha=0.3)

    # Accuracy
    acc_key = "binary_accuracy" if "binary_accuracy" in h else "accuracy"
    val_acc_key = f"val_{acc_key}"
    if acc_key in h:
        axes[1].plot(epochs, h[acc_key],     label="Train acc", color="#2d6a9f")
        axes[1].plot(epochs, h[val_acc_key], label="Val acc",   color="#e07b39", linestyle="--")
        axes[1].set_title("Accuracy")
        axes[1].set_xlabel("Epoch")
        axes[1].legend()
        axes[1].grid(alpha=0.3)

    fig.tight_layout()
    path = output_dir / "training_history.png"
    fig.savefig(path, dpi=120)
    plt.close(fig)
    logger.info("Training history plot saved to %s", path)


# ── Internal plot helpers ─────────────────────────────────────────────────────

def _plot_confusion_matrix(
    cm: np.ndarray,
    class_names: Tuple[str, ...],
    path: Path,
) -> None:
    import matplotlib  # noqa: PLC0415
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt  # noqa: PLC0415
    import seaborn as sns  # noqa: PLC0415

    fig, ax = plt.subplots(figsize=(6, 5))
    sns.heatmap(
        cm, annot=True, fmt="d", cmap="Blues",
        xticklabels=class_names, yticklabels=class_names,
        ax=ax,
    )
    ax.set_ylabel("True label")
    ax.set_xlabel("Predicted label")
    ax.set_title("Confusion Matrix")
    fig.tight_layout()
    fig.savefig(path, dpi=120)
    plt.close(fig)
    logger.info("Confusion matrix saved to %s", path)


def _plot_roc(
    fpr: np.ndarray,
    tpr: np.ndarray,
    auc: float,
    path: Path,
) -> None:
    import matplotlib  # noqa: PLC0415
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt  # noqa: PLC0415

    fig, ax = plt.subplots(figsize=(6, 5))
    ax.plot(fpr, tpr, color="#2d6a9f", lw=2, label=f"ROC (AUC = {auc:.4f})")
    ax.plot([0, 1], [0, 1], color="#cccccc", linestyle="--", lw=1)
    ax.set_xlim([0.0, 1.0])
    ax.set_ylim([0.0, 1.02])
    ax.set_xlabel("False Positive Rate")
    ax.set_ylabel("True Positive Rate")
    ax.set_title("ROC Curve")
    ax.legend(loc="lower right")
    ax.grid(alpha=0.3)
    fig.tight_layout()
    fig.savefig(path, dpi=120)
    plt.close(fig)
    logger.info("ROC curve saved to %s", path)
