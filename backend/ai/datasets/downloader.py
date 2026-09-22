"""Kaggle dataset downloader with integrity validation and structured extraction."""
from __future__ import annotations

import json
import logging
import os
import shutil
import zipfile
from pathlib import Path
from typing import Optional

logger = logging.getLogger(__name__)


# ── Supported datasets ────────────────────────────────────────────────────────

KNOWN_DATASETS: dict[str, dict] = {
    # Primary: binary accident/non-accident frames from CCTV footage
    "ckay16/accident-detection-from-cctv-footage": {
        "description": "Accident detection from CCTV footage (binary classification)",
        "expected_classes": ["Accident", "Non Accident"],
        "splits": ["train", "test"],
    },
    # Secondary: car accident images
    "wanderdust/car-accident-detection-image-data": {
        "description": "Car accident detection image dataset",
        "expected_classes": ["accident", "non_accident"],
        "splits": ["train", "test"],
    },
    # Tertiary: broader road incident dataset
    "sanchit2843/car-accident-dataset": {
        "description": "Car accident dataset with multiple categories",
        "expected_classes": ["accident", "no_accident"],
        "splits": ["train"],
    },
}


# ── Credential helpers ────────────────────────────────────────────────────────

def _kaggle_credentials_available() -> bool:
    """Check if Kaggle credentials exist (env vars take precedence over file)."""
    has_env = bool(os.getenv("KAGGLE_USERNAME") and os.getenv("KAGGLE_KEY"))
    has_file = Path(os.path.expanduser("~/.kaggle/kaggle.json")).exists()
    return has_env or has_file


def _write_kaggle_credentials(username: str, key: str) -> None:
    """Persist credentials to ~/.kaggle/kaggle.json."""
    cred_path = Path(os.path.expanduser("~/.kaggle/kaggle.json"))
    cred_path.parent.mkdir(exist_ok=True)
    cred_path.write_text(json.dumps({"username": username, "key": key}))
    cred_path.chmod(0o600)
    logger.info("Kaggle credentials saved to %s", cred_path)


# ── Core downloader ───────────────────────────────────────────────────────────

class KaggleDownloader:
    """Downloads and extracts Kaggle competition or dataset archives."""

    def __init__(self, target_dir: Path) -> None:
        self.target_dir = Path(target_dir)

    # ── public ────────────────────────────────────────────────────────────────

    def download(
        self,
        dataset: str,
        *,
        username: Optional[str] = None,
        key: Optional[str] = None,
        force: bool = False,
    ) -> Path:
        """Download a Kaggle dataset and return the extraction root.

        Args:
            dataset:  ``owner/dataset-name`` slug from the Kaggle URL.
            username: Kaggle username (falls back to env / credential file).
            key:      Kaggle API key  (falls back to env / credential file).
            force:    Re-download even if target directory already exists.

        Returns:
            Path to the extracted dataset directory.
        """
        if username and key:
            _write_kaggle_credentials(username, key)

        if not _kaggle_credentials_available():
            raise EnvironmentError(
                "Kaggle credentials not found.\n"
                "  Option 1: set KAGGLE_USERNAME and KAGGLE_KEY environment variables.\n"
                "  Option 2: place your kaggle.json at ~/.kaggle/kaggle.json\n"
                "  Option 3: pass username= and key= to download().\n"
                "  Get your API key at https://www.kaggle.com/account"
            )

        extract_dir = self.target_dir / dataset.split("/")[-1]

        if extract_dir.exists() and not force:
            logger.info("Dataset already present at %s — skipping download.", extract_dir)
            return extract_dir

        self.target_dir.mkdir(parents=True, exist_ok=True)
        zip_path = self.target_dir / f"{dataset.split('/')[-1]}.zip"

        self._kaggle_download(dataset, zip_path)
        self._extract(zip_path, extract_dir)
        zip_path.unlink(missing_ok=True)

        logger.info("Dataset ready at %s", extract_dir)
        return extract_dir

    # ── private ───────────────────────────────────────────────────────────────

    @staticmethod
    def _kaggle_download(dataset: str, dest: Path) -> None:
        try:
            import kaggle  # noqa: PLC0415
        except ImportError as exc:
            raise ImportError(
                "kaggle package not installed. Run: pip install kaggle"
            ) from exc

        logger.info("Downloading %s from Kaggle…", dataset)
        kaggle.api.authenticate()
        kaggle.api.dataset_download_files(
            dataset,
            path=str(dest.parent),
            unzip=False,
            quiet=False,
        )
        # kaggle saves as <dataset-name>.zip
        downloaded = dest.parent / f"{dataset.split('/')[-1]}.zip"
        if downloaded != dest and downloaded.exists():
            downloaded.rename(dest)

    @staticmethod
    def _extract(zip_path: Path, extract_dir: Path) -> None:
        logger.info("Extracting %s …", zip_path.name)
        extract_dir.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(zip_path, "r") as zf:
            zf.extractall(extract_dir)


# ── Dataset structure validator ───────────────────────────────────────────────

class DatasetValidator:
    """Validates that an extracted dataset has the expected directory structure."""

    @staticmethod
    def find_class_dirs(root: Path, class_names: list[str]) -> dict[str, Path]:
        """Recursively search root for directories matching class_names (case-insensitive).

        Returns a mapping of canonical_name → found_path.
        Raises FileNotFoundError if any class directory is missing.
        """
        found: dict[str, Path] = {}
        lower_map = {name.lower(): name for name in class_names}

        for dirpath in sorted(root.rglob("*")):
            if dirpath.is_dir() and dirpath.name.lower() in lower_map:
                canonical = lower_map[dirpath.name.lower()]
                if canonical not in found:
                    found[canonical] = dirpath

        missing = [n for n in class_names if n not in found]
        if missing:
            raise FileNotFoundError(
                f"Could not find class directories for: {missing}\n"
                f"Searched under: {root}\n"
                f"Found directories: {[str(p) for p in found.values()]}"
            )
        return found

    @staticmethod
    def count_images(class_dirs: dict[str, Path]) -> dict[str, int]:
        """Count images per class directory."""
        extensions = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}
        return {
            name: sum(1 for f in path.rglob("*") if f.suffix.lower() in extensions)
            for name, path in class_dirs.items()
        }

    @classmethod
    def report(cls, class_dirs: dict[str, Path]) -> None:
        counts = cls.count_images(class_dirs)
        total  = sum(counts.values())
        logger.info("Dataset summary:")
        for name, count in counts.items():
            pct = count / total * 100 if total else 0
            logger.info("  %-20s %5d images  (%5.1f%%)", name, count, pct)
        logger.info("  %-20s %5d images", "TOTAL", total)


# ── Convenience function ──────────────────────────────────────────────────────

def download_dataset(
    dataset: str = "ckay16/accident-detection-from-cctv-footage",
    target_dir: str | Path = "ai/data/raw",
    *,
    username: Optional[str] = None,
    key: Optional[str] = None,
    force: bool = False,
) -> Path:
    """One-shot download helper.

    Usage::

        from ai.datasets.downloader import download_dataset
        root = download_dataset(username="you", key="your-api-key")
    """
    dl = KaggleDownloader(Path(target_dir))
    return dl.download(dataset, username=username, key=key, force=force)
