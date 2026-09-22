"""Background daemon that periodically fine-tunes the CNN on collected pseudo-labels."""
from __future__ import annotations

import logging
import threading

logger = logging.getLogger(__name__)

_WAKEUP_INTERVAL = 180   # seconds between fine-tune passes
_MIN_SAMPLES     = 40    # skip if buffer is too thin (lower = learns sooner)
_SAMPLE_SIZE     = 128   # balanced samples drawn per pass


class OnlineLearner:
    """Wakes every _WAKEUP_INTERVAL seconds and fine-tunes the CNN head
    on whatever pseudo-labelled crops have accumulated in the replay buffer.

    Requirements before a pass runs:
    - At least _MIN_SAMPLES total entries in the buffer.
    - Both classes (accident / non-accident) must be present.
    - The CNN model must be loaded (no-op when heuristic-only mode is active).
    """

    def __init__(self) -> None:
        self._thread: threading.Thread | None = None
        self._stop   = threading.Event()

    def start(self) -> None:
        if self._thread and self._thread.is_alive():
            return
        self._stop.clear()
        self._thread = threading.Thread(
            target=self._loop, daemon=True, name="online-learner",
        )
        self._thread.start()
        logger.info("[OnlineLearner] started — fine-tune every %ds", _WAKEUP_INTERVAL)

    def stop(self) -> None:
        self._stop.set()

    # ── internal ──────────────────────────────────────────────────────────────

    def _loop(self) -> None:
        while not self._stop.wait(_WAKEUP_INTERVAL):
            try:
                self._train_pass()
            except Exception as exc:  # noqa: BLE001
                logger.error("[OnlineLearner] error during fine-tune pass: %s", exc)

    def _train_pass(self) -> None:
        from app.services.learning.replay_buffer import replay_buffer  # noqa: PLC0415
        from ai.inference.classifier import get_classifier              # noqa: PLC0415

        n_neg, n_pos = replay_buffer.class_counts()
        total = n_neg + n_pos

        if total < _MIN_SAMPLES:
            logger.debug("[OnlineLearner] only %d/%d samples — skipping", total, _MIN_SAMPLES)
            return

        if n_pos == 0 or n_neg == 0:
            logger.debug("[OnlineLearner] single class only — skipping")
            return

        crops, labels = replay_buffer.sample(_SAMPLE_SIZE)
        if not crops:
            return

        clf = get_classifier()
        clf.fine_tune(crops, labels)
        logger.info(
            "[OnlineLearner] fine-tuned on %d samples (buffer: %d pos / %d neg)",
            len(crops), n_pos, n_neg,
        )


online_learner = OnlineLearner()
