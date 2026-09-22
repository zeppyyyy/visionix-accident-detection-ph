"""tf.data.Dataset builder — stratified split, class balancing, prefetch pipeline."""
from __future__ import annotations

import logging
from pathlib import Path
from typing import Callable, Dict, List, Optional, Tuple

import numpy as np

logger = logging.getLogger(__name__)


# ── Public API ────────────────────────────────────────────────────────────────

def build_datasets(
    class_dirs: Dict[str, Path],
    class_names: Tuple[str, ...],
    *,
    input_size: Tuple[int, int] = (224, 224),
    batch_size: int = 32,
    val_split: float = 0.15,
    test_split: float = 0.10,
    augment_fn: Optional[Callable] = None,
    use_class_weights: bool = True,
    prefetch_buffer: int = 4,
    seed: int = 42,
    cache_train: bool = False,
) -> Tuple["tf.data.Dataset", "tf.data.Dataset", "tf.data.Dataset", Dict[int, float]]:
    """Build (train_ds, val_ds, test_ds, class_weights) from a class_name → dir mapping.

    Strategy:
    - Stratified split per class to preserve imbalance ratio.
    - Train set receives augmentation (if augment_fn provided).
    - Val/test are deterministically ordered for reproducible evaluation.
    - class_weights computed from training labels for loss weighting.

    Args:
        class_dirs:        {class_name: directory_path} mapping.
        class_names:       Ordered tuple defining integer label mapping
                           (index = label; match accident_classifier convention).
        input_size:        (H, W) to resize every image to.
        batch_size:        Number of images per batch.
        val_split:         Fraction of data for validation.
        test_split:        Fraction of data for test.
        augment_fn:        Callable accepting a single float32 tensor [0,1] → tensor.
        use_class_weights: Compute sklearn-style balanced class weights.
        prefetch_buffer:   tf.data prefetch buffer size (AUTOTUNE if ≤ 0).
        seed:              NumPy random seed for deterministic splits.
        cache_train:       Cache the pre-augmentation dataset in memory (fast on RAM).

    Returns:
        (train_ds, val_ds, test_ds, class_weight_dict)
        Each dataset yields (image_tensor, label_tensor) batches.
        class_weight_dict maps int label → float weight for keras fit().
    """
    import tensorflow as tf
    from sklearn.utils.class_weight import compute_class_weight  # type: ignore

    rng = np.random.default_rng(seed)

    # Build flat lists of (path_str, label_int)
    all_paths: List[str]  = []
    all_labels: List[int] = []

    for label_idx, class_name in enumerate(class_names):
        if class_name not in class_dirs:
            logger.warning("class '%s' not found in class_dirs — skipping.", class_name)
            continue
        from .preprocessor import scan_image_files, remove_corrupt_images  # noqa: PLC0415
        images = remove_corrupt_images(scan_image_files(class_dirs[class_name]))
        logger.info("Class %-20s (label=%d): %d valid images", class_name, label_idx, len(images))
        all_paths.extend(str(p) for p in images)
        all_labels.extend([label_idx] * len(images))

    all_paths  = np.array(all_paths,  dtype=object)
    all_labels = np.array(all_labels, dtype=np.int32)

    # Stratified split
    train_paths, train_labels, val_paths, val_labels, test_paths, test_labels = (
        _stratified_split(all_paths, all_labels, val_split, test_split, rng)
    )

    logger.info(
        "Split sizes — train: %d  val: %d  test: %d",
        len(train_labels), len(val_labels), len(test_labels),
    )

    # Class weights (computed on train only)
    class_weight_dict: Dict[int, float] = {}
    if use_class_weights:
        unique = np.unique(train_labels)
        weights = compute_class_weight("balanced", classes=unique, y=train_labels)
        class_weight_dict = {int(k): float(v) for k, v in zip(unique, weights)}
        logger.info("Class weights: %s", class_weight_dict)

    # tf.data pipelines
    prefetch = tf.data.AUTOTUNE if prefetch_buffer <= 0 else prefetch_buffer

    H, W = input_size

    def load_image(path: "tf.Tensor", label: "tf.Tensor"):
        img = tf.io.read_file(path)
        img = tf.image.decode_image(img, channels=3, expand_animations=False)
        img = tf.cast(img, tf.float32) / 255.0
        img = tf.image.resize(img, [H, W])
        img.set_shape([H, W, 3])
        return img, label

    def apply_augment(img, label):
        img = augment_fn(img)
        img = tf.clip_by_value(img, 0.0, 1.0)
        return img, label

    # ── Train ─────────────────────────────────────────────────────────────────
    train_ds = (
        tf.data.Dataset.from_tensor_slices((train_paths, train_labels))
        .shuffle(len(train_paths), seed=seed, reshuffle_each_iteration=True)
        .map(load_image, num_parallel_calls=tf.data.AUTOTUNE)
    )
    if cache_train:
        train_ds = train_ds.cache()
    if augment_fn is not None:
        train_ds = train_ds.map(apply_augment, num_parallel_calls=tf.data.AUTOTUNE)
    train_ds = train_ds.batch(batch_size).prefetch(prefetch)

    # ── Validation ────────────────────────────────────────────────────────────
    val_ds = (
        tf.data.Dataset.from_tensor_slices((val_paths, val_labels))
        .map(load_image, num_parallel_calls=tf.data.AUTOTUNE)
        .batch(batch_size)
        .prefetch(prefetch)
    )

    # ── Test ─────────────────────────────────────────────────────────────────
    test_ds = (
        tf.data.Dataset.from_tensor_slices((test_paths, test_labels))
        .map(load_image, num_parallel_calls=tf.data.AUTOTUNE)
        .batch(batch_size)
        .prefetch(prefetch)
    )

    return train_ds, val_ds, test_ds, class_weight_dict


# ── Helpers ───────────────────────────────────────────────────────────────────

def _stratified_split(
    paths: np.ndarray,
    labels: np.ndarray,
    val_split: float,
    test_split: float,
    rng: np.random.Generator,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Stratified train/val/test split preserving per-class ratios."""
    train_p, train_l = [], []
    val_p,   val_l   = [], []
    test_p,  test_l  = [], []

    for cls in np.unique(labels):
        idx = np.where(labels == cls)[0]
        idx = rng.permutation(idx)

        n      = len(idx)
        n_test = max(1, int(n * test_split))
        n_val  = max(1, int(n * val_split))

        test_idx  = idx[:n_test]
        val_idx   = idx[n_test:n_test + n_val]
        train_idx = idx[n_test + n_val:]

        train_p.extend(paths[train_idx]);  train_l.extend(labels[train_idx])
        val_p.extend(paths[val_idx]);      val_l.extend(labels[val_idx])
        test_p.extend(paths[test_idx]);    test_l.extend(labels[test_idx])

    return (
        np.array(train_p), np.array(train_l, dtype=np.int32),
        np.array(val_p),   np.array(val_l,   dtype=np.int32),
        np.array(test_p),  np.array(test_l,  dtype=np.int32),
    )
