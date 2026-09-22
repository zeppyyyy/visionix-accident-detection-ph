"""Image preprocessing — validation, resizing, normalization for the training pipeline."""
from __future__ import annotations

import logging
from pathlib import Path
from typing import Optional, Tuple

import cv2
import numpy as np

logger = logging.getLogger(__name__)

# Supported image file extensions
_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".bmp", ".webp", ".tiff", ".tif"}


# ── Single-image preprocessing ────────────────────────────────────────────────

def load_and_preprocess(
    path: str | Path,
    target_size: Tuple[int, int] = (224, 224),
    normalize: bool = True,
) -> Optional[np.ndarray]:
    """Load an image from disk and return a float32 array ready for inference.

    Args:
        path:        Path to the image file.
        target_size: (H, W) output resolution.
        normalize:   If True, scale pixels to [0, 1].

    Returns:
        Float32 ndarray of shape (H, W, 3), or None if loading fails.
    """
    img = _read_image(Path(path))
    if img is None:
        return None
    img = _ensure_rgb(img)
    img = cv2.resize(img, (target_size[1], target_size[0]), interpolation=cv2.INTER_AREA)
    if normalize:
        img = img.astype(np.float32) / 255.0
    return img


def preprocess_frame_crop(
    frame: np.ndarray,
    bbox: Tuple[int, int, int, int],
    target_size: Tuple[int, int] = (224, 224),
    context_margin: float = 0.25,
) -> np.ndarray:
    """Crop a detection bounding box from a frame with context margin.

    Expands the crop by `context_margin` on each side (clamped to frame bounds)
    so the model sees surrounding road context — important for accident scenes.

    Args:
        frame:          Full BGR frame from OpenCV.
        bbox:           (x1, y1, x2, y2) in pixel coordinates.
        target_size:    Output resolution for the CNN.
        context_margin: Fraction of box dimensions to add as margin.

    Returns:
        Float32 RGB array of shape (H, W, 3), normalised to [0, 1].
    """
    h, w = frame.shape[:2]
    x1, y1, x2, y2 = bbox

    # Expand with margin
    bw, bh = max(x2 - x1, 1), max(y2 - y1, 1)
    mx, my = int(bw * context_margin), int(bh * context_margin)
    x1 = max(0, x1 - mx)
    y1 = max(0, y1 - my)
    x2 = min(w, x2 + mx)
    y2 = min(h, y2 + my)

    crop = frame[y1:y2, x1:x2]
    if crop.size == 0:
        crop = frame  # fallback: use full frame

    # BGR → RGB
    crop = cv2.cvtColor(crop, cv2.COLOR_BGR2RGB)
    crop = cv2.resize(crop, (target_size[1], target_size[0]), interpolation=cv2.INTER_AREA)
    return crop.astype(np.float32) / 255.0


# ── Dataset-level utilities ────────────────────────────────────────────────────

def scan_image_files(directory: Path) -> list[Path]:
    """Return all image files under directory, sorted for reproducibility."""
    return sorted(
        p for p in directory.rglob("*")
        if p.is_file() and p.suffix.lower() in _IMAGE_EXTENSIONS
    )


def validate_dataset_directory(
    class_dirs: dict[str, Path],
    min_images_per_class: int = 50,
) -> dict[str, list[Path]]:
    """Validate and collect image paths for each class.

    Args:
        class_dirs: mapping of class_name → directory.
        min_images_per_class: raise ValueError if any class has fewer images.

    Returns:
        mapping of class_name → sorted list of image Paths.

    Raises:
        ValueError: if any class falls below the minimum image count.
    """
    result: dict[str, list[Path]] = {}
    for class_name, dir_path in class_dirs.items():
        images = scan_image_files(dir_path)
        if len(images) < min_images_per_class:
            raise ValueError(
                f"Class '{class_name}' has only {len(images)} images "
                f"(minimum required: {min_images_per_class}). "
                f"Add more data or lower min_images_per_class."
            )
        result[class_name] = images
        logger.debug("Class %-20s: %d images", class_name, len(images))
    return result


def remove_corrupt_images(image_paths: list[Path]) -> list[Path]:
    """Filter out images that cannot be decoded by OpenCV.

    Reads a small header region — fast even for large datasets.
    """
    valid: list[Path] = []
    removed = 0
    for p in image_paths:
        try:
            img = cv2.imread(str(p), cv2.IMREAD_UNCHANGED)
            if img is not None and img.size > 0:
                valid.append(p)
            else:
                removed += 1
                logger.debug("Corrupt / unreadable image: %s", p)
        except Exception:  # noqa: BLE001
            removed += 1
            logger.debug("Exception reading image: %s", p)

    if removed:
        logger.warning("Removed %d corrupt image(s) from dataset.", removed)
    return valid


# ── Internal helpers ──────────────────────────────────────────────────────────

def _read_image(path: Path) -> Optional[np.ndarray]:
    img = cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
    if img is None or img.size == 0:
        logger.warning("Could not read image: %s", path)
        return None
    return img


def _ensure_rgb(img: np.ndarray) -> np.ndarray:
    """Convert any OpenCV image to 3-channel uint8 RGB."""
    if img.ndim == 2:
        # Grayscale → replicate to 3 channels
        img = cv2.cvtColor(img, cv2.COLOR_GRAY2RGB)
    elif img.shape[2] == 4:
        # BGRA → RGB
        img = cv2.cvtColor(img, cv2.COLOR_BGRA2RGB)
    elif img.shape[2] == 3:
        # BGR → RGB
        img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    return img
