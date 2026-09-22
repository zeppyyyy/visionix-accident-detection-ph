"""Thread-safe circular replay buffer for online learning pseudo-labels."""
from __future__ import annotations

import random
import threading
from collections import deque

import numpy as np


class ReplayBuffer:
    """Fixed-capacity buffer of (crop_uint8, label) pairs.

    Stores crops as uint8 to minimise memory.  sample() returns normalised
    float32 arrays balanced across the two classes so the fine-tuning step
    doesn't overfit to whichever class is more frequent in the stream.
    """

    def __init__(self, maxsize: int = 500) -> None:
        self._buf: deque[tuple[np.ndarray, int]] = deque(maxlen=maxsize)
        self._lock = threading.Lock()

    def push(self, crop: np.ndarray, label: int) -> None:
        """Add a BGR crop with binary label (0=non_accident, 1=accident)."""
        u8 = crop.astype(np.uint8) if crop.dtype != np.uint8 else crop
        with self._lock:
            self._buf.append((u8, label))

    def sample(self, n: int) -> tuple[list[np.ndarray], list[int]]:
        """Return up to *n* class-balanced normalised float32 crops."""
        with self._lock:
            items = list(self._buf)

        pos = [(c, l) for c, l in items if l == 1]
        neg = [(c, l) for c, l in items if l == 0]

        if not pos or not neg:
            return [], []

        half = max(n // 2, 1)
        chosen = random.sample(pos, min(half, len(pos))) + \
                 random.sample(neg, min(half, len(neg)))
        random.shuffle(chosen)

        crops  = [c.astype(np.float32) / 255.0 for c, _ in chosen]
        labels = [l for _, l in chosen]
        return crops, labels

    def class_counts(self) -> tuple[int, int]:
        """Return (n_negative, n_positive)."""
        with self._lock:
            pos = sum(1 for _, l in self._buf if l == 1)
            return len(self._buf) - pos, pos

    def __len__(self) -> int:
        with self._lock:
            return len(self._buf)


replay_buffer = ReplayBuffer(maxsize=1000)
