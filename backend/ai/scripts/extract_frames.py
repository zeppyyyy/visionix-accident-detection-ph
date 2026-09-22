"""Extract training frames from the mexwell/motorcycle-accident-video-dataset.

Downloads the dataset via kagglehub, reads train.csv for labels, and saves
sampled frames into the class-directory layout expected by train.py:

    ai/data/motorcycle_accident/
        accident/      ← frames from accident videos
        non_accident/  ← frames from non-accident (driving) videos

Usage::

    cd backend
    python -m ai.scripts.extract_frames

    # custom output directory
    python -m ai.scripts.extract_frames --out-dir ai/data/motorcycle_accident

    # control frame sampling rate (default: 1 frame every 2 seconds)
    python -m ai.scripts.extract_frames --fps 0.5

Then train with the extracted frames::

    python -m ai.scripts.train --data-dir ai/data/motorcycle_accident \\
        --backbone mobilenet_v2 --epochs 20 --batch-size 16

"""
from __future__ import annotations

import argparse
import csv
import logging
import sys
from pathlib import Path

import cv2

logger = logging.getLogger(__name__)

# CSV 'case' column values → canonical class label
_CASE_CLASS_MAP: dict[str, str] = {
    "accident":  "accident",
    "driving":   "non_accident",
    "normal":    "non_accident",
    "no_accident": "non_accident",
}

_VIDEO_EXTENSIONS = {".mp4", ".avi", ".mov", ".mkv", ".wmv", ".flv", ".webm"}


def _load_labels_from_csv(csv_path: Path) -> dict[str, str]:
    """Return {filename: label} from train.csv. Falls back to filename heuristic."""
    labels: dict[str, str] = {}
    try:
        with open(csv_path, newline="") as f:
            for row in csv.DictReader(f):
                fname = row.get("filename", "").strip()
                case  = row.get("case", "").strip().lower()
                label = _CASE_CLASS_MAP.get(case)
                if fname and label:
                    labels[fname] = label
        logger.info("Loaded %d labels from %s", len(labels), csv_path)
    except Exception as exc:  # noqa: BLE001
        logger.warning("Could not read CSV %s: %s — falling back to filename heuristic", csv_path, exc)
    return labels


def _classify_by_filename(name: str) -> str | None:
    """Fallback: classify from filename prefix (accident_* vs driving_*)."""
    lower = name.lower()
    if lower.startswith("accident"):
        return "accident"
    if lower.startswith(("driving", "normal", "no_accident")):
        return "non_accident"
    return None


def extract_frames(
    dataset_root: Path,
    out_dir: Path,
    fps: float = 0.5,
    max_frames_per_video: int = 60,
    jpg_quality: int = 90,
) -> dict[str, int]:
    """Walk dataset_root, find videos, extract frames, save to out_dir/<class>/.

    Reads train.csv for labels; falls back to filename-prefix heuristic.
    Returns a dict of {class_name: frame_count}.
    """
    counts: dict[str, int] = {"accident": 0, "non_accident": 0}

    accident_dir     = out_dir / "accident"
    non_accident_dir = out_dir / "non_accident"
    accident_dir.mkdir(parents=True, exist_ok=True)
    non_accident_dir.mkdir(parents=True, exist_ok=True)

    # Load CSV labels (may be at root or one level up)
    labels: dict[str, str] = {}
    for csv_candidate in dataset_root.rglob("train.csv"):
        labels = _load_labels_from_csv(csv_candidate)
        if labels:
            break

    videos = [p for p in dataset_root.rglob("*") if p.suffix.lower() in _VIDEO_EXTENSIONS]
    if not videos:
        logger.warning("No video files found under %s", dataset_root)
        return counts

    logger.info("Found %d video files", len(videos))

    for video_path in sorted(videos):
        label = labels.get(video_path.name) or _classify_by_filename(video_path.name)
        if label is None:
            logger.warning("Cannot classify %s — skipping", video_path.name)
            continue

        dest_dir = accident_dir if label == "accident" else non_accident_dir
        _extract_video_frames(
            video_path=video_path,
            dest_dir=dest_dir,
            label=label,
            fps=fps,
            max_frames=max_frames_per_video,
            jpg_quality=jpg_quality,
            counts=counts,
        )

    logger.info("Extraction complete: accident=%d, non_accident=%d", counts["accident"], counts["non_accident"])
    return counts


def _extract_video_frames(
    video_path: Path,
    dest_dir: Path,
    label: str,
    fps: float,
    max_frames: int,
    jpg_quality: int,
    counts: dict[str, int],
) -> None:
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        logger.warning("Cannot open %s", video_path)
        return

    video_fps   = cap.get(cv2.CAP_PROP_FPS) or 25.0
    frame_step  = max(1, int(round(video_fps / fps)))
    stem        = video_path.stem

    frame_idx   = 0
    saved       = 0

    while saved < max_frames:
        ret, frame = cap.read()
        if not ret:
            break
        if frame_idx % frame_step == 0:
            out_path = dest_dir / f"{stem}_f{frame_idx:06d}.jpg"
            cv2.imwrite(str(out_path), frame, [cv2.IMWRITE_JPEG_QUALITY, jpg_quality])
            counts[label] += 1
            saved += 1
        frame_idx += 1

    cap.release()
    logger.debug("  %s → %d frames (%s)", video_path.name, saved, label)


def _download_dataset() -> Path:
    try:
        import kagglehub  # type: ignore[import]
    except ImportError:
        logger.error("kagglehub not installed. Run: pip install kagglehub")
        sys.exit(1)

    logger.info("Downloading mexwell/motorcycle-accident-video-dataset via kagglehub …")
    path = kagglehub.dataset_download("mexwell/motorcycle-accident-video-dataset")
    logger.info("Dataset downloaded to: %s", path)
    return Path(path)


def parse_args(argv=None) -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Extract frames from motorcycle accident video dataset.")
    p.add_argument(
        "--data-dir",
        type=Path,
        default=None,
        metavar="PATH",
        help="Path to already-downloaded dataset root (skip download)",
    )
    p.add_argument(
        "--out-dir",
        type=Path,
        default=Path("ai/data/motorcycle_accident"),
        metavar="PATH",
        help="Output directory for extracted frames",
    )
    p.add_argument(
        "--fps",
        type=float,
        default=0.5,
        metavar="N",
        help="Frames to extract per second of video (default: 0.5 = 1 frame per 2 s)",
    )
    p.add_argument(
        "--max-frames",
        type=int,
        default=60,
        metavar="N",
        help="Maximum frames per video file (default: 60)",
    )
    p.add_argument(
        "--quality",
        type=int,
        default=90,
        metavar="0-100",
        help="JPEG quality for saved frames (default: 90)",
    )
    return p.parse_args(argv)


def main(argv=None) -> int:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)-8s %(message)s",
    )
    args = parse_args(argv)

    dataset_root = Path(args.data_dir) if args.data_dir else _download_dataset()

    counts = extract_frames(
        dataset_root=dataset_root,
        out_dir=args.out_dir,
        fps=args.fps,
        max_frames_per_video=args.max_frames,
        jpg_quality=args.quality,
    )

    total = sum(counts.values())
    if total == 0:
        logger.error(
            "No frames were extracted. Check that the dataset folder names match:\n"
            "  accident / accidents / crash / positive\n"
            "  non_accident / non-accident / normal / negative / no_accident\n"
            "Actual subfolders: %s",
            [p.name for p in dataset_root.rglob("*") if p.is_dir()][:20],
        )
        return 1

    print(f"\nFrames saved to: {args.out_dir}")
    print(f"  accident:     {counts['accident']}")
    print(f"  non_accident: {counts['non_accident']}")
    print(f"\nNow run training:")
    print(f"  python -m ai.scripts.train --data-dir {args.out_dir} --backbone mobilenet_v2 --epochs 20 --batch-size 16")
    return 0


if __name__ == "__main__":
    sys.exit(main())
