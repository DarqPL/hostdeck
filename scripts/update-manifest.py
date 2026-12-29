import json
import os
from pathlib import Path
from urllib.parse import quote


def manifest(directory, repository, tag):
    platforms = {}
    for installer, pattern in (("nsis", "*-setup.exe"), ("msi", "*.msi")):
        # Fail the release on missing or ambiguous installer/signature pairs.
        artifact, = directory.glob(pattern)
        signature = Path(f"{artifact}.sig").read_text(encoding="utf-8").strip()
        if not signature:
            raise ValueError(f"Empty signature for {artifact.name}")
        platforms[f"windows-x86_64-{installer}"] = {
            "url": f"https://github.com/{repository}/releases/download/{quote(tag)}/{quote(artifact.name)}",
            "signature": signature,
        }
    return {"version": tag.removeprefix("v"), "platforms": platforms}


if __name__ == "__main__":
    directory = Path("release-artifacts")
    data = manifest(directory, os.environ["GITHUB_REPOSITORY"], os.environ["GITHUB_REF_NAME"])
    (directory / "version.json").write_text(json.dumps(data, indent=2), encoding="utf-8")
