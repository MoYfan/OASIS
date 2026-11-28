"""Assemble the static OASIS homepage using only the Python standard library."""

from hashlib import sha256
from pathlib import Path
import shutil


def assemble_pdf(root, site, name):
    parts = root / f"{name}-parts"
    expected = (parts / "sha256.txt").read_text(encoding="ascii").strip()
    digest = sha256()
    temp_pdf = site / f"{name}.pdf.tmp"
    try:
        with temp_pdf.open("wb") as pdf:
            for part in sorted(parts.glob("*.part")):
                with part.open("rb") as stream:
                    for block in iter(lambda: stream.read(1024 * 1024), b""):
                        pdf.write(block)
                        digest.update(block)
        if digest.hexdigest() != expected:
            raise ValueError(f"{name}.pdf checksum mismatch. Check that all PDF parts were uploaded.")
        temp_pdf.replace(site / f"{name}.pdf")
    finally:
        temp_pdf.unlink(missing_ok=True)
    print(f"Verified {name}.pdf: {expected}")


def build(output_dir=None):
    root = Path(__file__).resolve().parents[1]
    site = Path(output_dir) if output_dir is not None else root / "_site"
    site.mkdir(parents=True, exist_ok=True)
    for name in ("paper", "supp"):
        assemble_pdf(root, site, name)
    shutil.copy2(root / "index.html", site)
    shutil.copytree(root / "assets", site / "assets", dirs_exist_ok=True)
    print(f"Built {site} with verified paper and supplementary PDFs")


if __name__ == "__main__":
    build()
