"""Generate C:\\Learning_Tracks_Web_2026\\manifest_assets.json as Single Source of Truth."""

from __future__ import annotations

import datetime
import hashlib
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import download_and_setup as das

ROOT = Path(r"C:\Learning_Tracks_Web_2026")
MANIFEST_PATH = ROOT / "manifest_assets.json"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest().lower()


def find_gk_root(base: Path) -> Path:
    hits = list(base.rglob("index_v7.html"))
    if len(hits) != 1:
        raise RuntimeError(f"Expected 1 index_v7.html under {base}, found {hits}")
    return hits[0].parent


def entry_for(path: Path, backup_path: Path | None = None, drive_id: str | None = None, source_rel: str | None = None) -> dict:
    item: dict = {
        "rel_path": str(path.relative_to(ROOT)).replace("\\", "/"),
        "size_bytes": path.stat().st_size,
        "sha256": sha256_file(path),
    }
    if drive_id:
        item["drive_id"] = drive_id
    if backup_path and backup_path.is_file():
        item["clean_backup_rel_path"] = str(backup_path.relative_to(ROOT)).replace("\\", "/")
        item["clean_backup_size_bytes"] = backup_path.stat().st_size
        item["clean_backup_sha256"] = sha256_file(backup_path)
    if source_rel:
        item["source_track_rel_path"] = source_rel
    return item


def main() -> int:
    gk_root = find_gk_root(ROOT / "02_GK_Tracks_v17_0")
    gk_backup_root = find_gk_root(ROOT / "_backups" / "v17_0_clean")
    gk_rel_sub = str(gk_root.relative_to(ROOT)).replace("\\", "/")

    standalone_map_path = ROOT / "_qa_scripts" / "reports" / "v17_standalone_source_map.json"
    standalone_map: dict[str, str] = {}
    if standalone_map_path.is_file():
        standalone_map = json.loads(standalone_map_path.read_text(encoding="utf-8"))

    code_entries = [
        entry_for(
            ROOT / "01_Code_Tracks_v12_10" / fn,
            ROOT / "_backups" / "v12_10_clean" / fn,
            drive_id=fid,
        )
        for fn, fid, _, _ in das.CODE_TRACKS
    ]

    studio_entries = [
        entry_for(
            ROOT / "03_Interview_Studios" / fn,
            ROOT / "_backups" / "interview_studios_clean" / fn,
            drive_id=fid,
        )
        for fn, fid, _, _ in das.INTERVIEW_STUDIOS
    ]

    gk_part_entries = [
        entry_for(ROOT / "02_GK_Tracks_v17_0" / fn, drive_id=fid)
        for fn, fid, _, _ in das.GK_SPLIT_PARTS
    ]

    zip_path = ROOT / "02_GK_Tracks_v17_0" / das.GK_ZIP_NAME
    gk_zip_entry = entry_for(zip_path)

    gk_extracted_entries = []
    for p in sorted(gk_root.rglob("*")):
        if p.is_file():
            rel_inside = p.relative_to(gk_root)
            gk_extracted_entries.append(entry_for(p, gk_backup_root / rel_inside))

    v16_id_map = {fn: fid for fn, fid, _, _ in das.STANDALONE_V16_COURSES}
    v16_entries = [
        entry_for(p, drive_id=v16_id_map.get(p.name))
        for p in sorted((ROOT / "02b_GK_Standalone_32_Courses").glob("*_course_v16.html"))
    ]

    v17_standalone_entries = []
    for p in sorted((ROOT / "02b_GK_Standalone_32_Courses" / "v17_standalone").glob("*_course_v17.html")):
        slug = p.name.removesuffix("_course_v17.html")
        v17_standalone_entries.append(entry_for(p, source_rel=standalone_map.get(slug)))

    index_pages = [
        entry_for(ROOT / "01_Code_Tracks_v12_10" / "index_code_tracks.html"),
    ]

    manifest = {
        "schema_version": "1.0",
        "generated_utc": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "root_dir": str(ROOT),
        "gk_v17_content_root": gk_rel_sub,
        "reference_docs": {
            "code_tracks_v12_10": "https://docs.google.com/document/d/15CyvYgzapTKaV7V_T_pbsoTQKqXFf-8uh0b_q2P-Pgo/edit",
            "gk_tracks_v17_0": "https://docs.google.com/document/d/1OsTSX0QTChsuSoCemUHZcbX7Laa5sfHn3_zNgkiokrg/edit",
        },
        "counts": {
            "code_tracks_v12_10": len(code_entries),
            "interview_studios": len(studio_entries),
            "gk_v17_split_parts": len(gk_part_entries),
            "gk_v17_extracted": len(gk_extracted_entries),
            "gk_standalone_v16": len(v16_entries),
            "gk_standalone_v17": len(v17_standalone_entries),
            "index_pages": len(index_pages),
        },
        "code_tracks_v12_10": code_entries,
        "interview_studios": studio_entries,
        "gk_v17_split_parts": gk_part_entries,
        "gk_v17_zip": gk_zip_entry,
        "gk_v17_extracted": gk_extracted_entries,
        "gk_standalone_v16": v16_entries,
        "gk_standalone_v17": v17_standalone_entries,
        "index_pages": index_pages,
    }

    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {MANIFEST_PATH} with counts: {manifest['counts']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
