"""TensorFlow augmentation pipeline tuned for Philippine road/CCTV conditions.

All augmentation layers are applied during training only. They are built as
tf.keras.Sequential layers so they are fused into the model graph and run on
GPU when available — zero Python overhead at training time.
"""
from __future__ import annotations

from typing import Tuple


def build_augmentation_pipeline(
    *,
    input_size: Tuple[int, int] = (224, 224),
    brightness_delta: float = 0.25,
    contrast_range: Tuple[float, float] = (0.75, 1.25),
    saturation_range: Tuple[float, float] = (0.7, 1.3),
    rotation_factor: float = 0.08,
    zoom_range: Tuple[float, float] = (0.85, 1.15),
    rain_probability: float = 0.25,
    seed: int = 42,
):
    """Return a tf.keras.Sequential of Keras preprocessing layers.

    The pipeline covers:
    - Geometric: random flip, rotation, zoom, translation
    - Photometric: brightness, contrast, saturation (handles overcast / dusk)
    - Synthetic rain: simulated streaks for Philippine weather conditions
    - Noise: Gaussian noise for CCTV compression artefacts

    Args:
        input_size:        Expected (H, W) input to normalise zoom fill.
        brightness_delta:  Max brightness shift as fraction of max pixel value.
        contrast_range:    (lower, upper) contrast multiplier bounds.
        saturation_range:  (lower, upper) saturation multiplier bounds.
        rotation_factor:   Fraction of 2π for random rotation range.
        zoom_range:        (min_zoom, max_zoom) crop/pad factors.
        rain_probability:  Probability of applying synthetic rain per image.
        seed:              Random seed for reproducibility.

    Returns:
        tf.keras.Sequential that accepts float32 tensors in [0, 1].
    """
    import tensorflow as tf
    from tensorflow import keras

    zoom_height = 1.0 - zoom_range[0]   # factor for RandomZoom

    layers = [
        # ── Geometric ────────────────────────────────────────────────────────
        keras.layers.RandomFlip("horizontal", seed=seed),
        keras.layers.RandomRotation(factor=rotation_factor, seed=seed),
        keras.layers.RandomZoom(
            height_factor=(-zoom_height, zoom_height),
            seed=seed,
        ),
        keras.layers.RandomTranslation(
            height_factor=0.05,
            width_factor=0.05,
            seed=seed,
        ),

        # ── Photometric ───────────────────────────────────────────────────────
        keras.layers.RandomBrightness(
            factor=brightness_delta,
            value_range=(0.0, 1.0),
            seed=seed,
        ),
        keras.layers.RandomContrast(
            factor=(1.0 - contrast_range[0]),
            seed=seed,
        ),
    ]

    aug = keras.Sequential(layers, name="augmentation")

    # ── Saturation + rain are applied via a wrapping Lambda ──────────────────
    # (RandomSaturation is not available in all TF versions)

    def augment_fn(x: "tf.Tensor") -> "tf.Tensor":
        x = aug(x, training=True)
        x = _random_saturation(x, saturation_range, seed)
        x = _random_gaussian_noise(x, stddev=0.015)
        x = tf.cond(
            tf.random.uniform(()) < rain_probability,
            lambda: _synthetic_rain(x),
            lambda: x,
        )
        return tf.clip_by_value(x, 0.0, 1.0)

    return augment_fn


# ── Sub-augmentations ─────────────────────────────────────────────────────────

def _random_saturation(
    x: "tf.Tensor",
    saturation_range: Tuple[float, float],
    seed: int,
) -> "tf.Tensor":
    import tensorflow as tf

    lower, upper = saturation_range
    factor = tf.random.uniform((), lower, upper, seed=seed)
    # Convert to HSV, scale S channel, convert back
    hsv = tf.image.rgb_to_hsv(x)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    s = tf.clip_by_value(s * factor, 0.0, 1.0)
    hsv = tf.stack([h, s, v], axis=-1)
    return tf.image.hsv_to_rgb(hsv)


def _random_gaussian_noise(x: "tf.Tensor", stddev: float = 0.015) -> "tf.Tensor":
    import tensorflow as tf

    noise = tf.random.normal(tf.shape(x), mean=0.0, stddev=stddev)
    return x + noise


def _synthetic_rain(x: "tf.Tensor") -> "tf.Tensor":
    """Overlay semi-transparent vertical streaks to simulate Philippine rain on CCTV.

    Fully vectorised — no Python loops over TF tensors, safe in graph mode.
    Generates a noise mask brightened along the vertical axis to simulate streaks.
    """
    import tensorflow as tf

    alpha = tf.random.uniform((), 0.06, 0.18)

    # Tall, narrow Gaussian noise — brightens columns to look like vertical rain
    h, w = tf.shape(x)[0], tf.shape(x)[1]
    h_f = tf.cast(h, tf.float32)
    w_f = tf.cast(w, tf.float32)

    # Random sparse column mask: each column independently kept with low probability
    col_mask = tf.cast(
        tf.random.uniform([1, w, 1]) < 0.15,   # ~15% of columns are "rain columns"
        tf.float32,
    )

    # Vertical gradient: brighter at top (rain falls down, more visible at top)
    ys = tf.linspace(1.0, 0.3, h)[:, tf.newaxis, tf.newaxis]   # (H, 1, 1)

    # Small Gaussian noise on top
    noise = tf.random.normal([h, w, 1], mean=0.5, stddev=0.15)
    noise = tf.clip_by_value(noise, 0.0, 1.0)

    rain_mask = col_mask * ys * noise                           # (H, W, 1)
    rain_mask = tf.broadcast_to(rain_mask, tf.shape(x))        # (H, W, 3)

    return x + rain_mask * alpha
