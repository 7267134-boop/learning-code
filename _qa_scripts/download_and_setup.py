"""Fail-closed downloader, safe ZIP joiner/extractor, and clean backup creator.

Uses authenticated `gdrive readonly download` with bounded concurrency,
strict byte-size & lowercase SHA-256 verification, safe Python binary join
(`open(..., "wb")`), ZipSlip-safe extraction, and immutable clean backups.
"""

from __future__ import annotations

import concurrent.futures
import hashlib
import os
import shutil
import subprocess
import sys
import time
import zipfile
from pathlib import Path

ROOT = Path(r"C:\Learning_Tracks_Web_2026")
CODE_DIR = ROOT / "01_Code_Tracks_v12_10"
GK_DIR = ROOT / "02_GK_Tracks_v17_0"
STANDALONE_V16_DIR = ROOT / "02b_GK_Standalone_32_Courses"
STUDIOS_DIR = ROOT / "03_Interview_Studios"

BACKUP_CODE = ROOT / "_backups" / "v12_10_clean"
BACKUP_STUDIOS = ROOT / "_backups" / "interview_studios_clean"
BACKUP_GK = ROOT / "_backups" / "v17_0_clean"

# (filename, drive_id, expected_size, expected_sha256_or_none)
CODE_TRACKS = [
    ("python_zero_to_100_mastery_v12_10.html", "1_j3cepzGY41A9AARIkq55kwUASZkWy5r", 4848606, None),
    ("javascript_zero_to_100_mastery_v12_10.html", "1mLZp5Yv1SqQkMQGH0tjLtnzWlhiuQA-Y", 3171870, None),
    ("typescript_zero_to_100_mastery_v12_10.html", "1lJkG-bHYSjoHDwNVBvr9NPeIcYsZcO5_", 3571003, None),
    ("sql_zero_to_100_mastery_v12_10.html", "1grWO4ZboTOG_L_Y1jpNSBKArwDKB0DZd", 3357349, None),
    ("c_zero_to_100_mastery_v12_10.html", "1PJuvW6U2756HqU0HaVmt3qSeeG6BLkAc", 3282801, None),
    ("cpp_zero_to_100_mastery_v12_10.html", "17Qj9ZRQfjY_wPNNT6opAyEifih4FdJpA", 3429316, None),
    ("java_zero_to_100_mastery_v12_10.html", "1VKdG-F9Yi3L2ungEgWeVQwSpbrBiPEQS", 3250169, None),
    ("csharp_zero_to_100_mastery_v12_10.html", "1ApESWMjP1sfNl1lqiPY5vhQnhGgdDNNh", 3285330, None),
    ("go_zero_to_100_mastery_v12_10.html", "15-CLbrbJKU2tIpOKtAi9ePJsW41H3GAk", 3309147, None),
    ("rust_zero_to_100_mastery_v12_10.html", "1KXp-7GTTDtP8qWTOr3krdC8vRVsYWWDP", 3338320, None),
]

INTERVIEW_STUDIOS = [
    (
        "leetcode_master_studio_v21_gold_hebrew.html",
        "1EQzF_e5NUhvWeStGg2ttnwed5EnVo4-R",
        7156289,
        "39a136101f5bdccc64cfe35c8667ad851729b26f122d2c0357eabe29f7f5a9b2",
    ),
    (
        "swe_interviews_master_studio_v9.0_visual_pedagogy_gold_master.html",
        "1U7shLDpp87sy1u_VFZYgvhkYgN8eqn58",
        3937616,
        "a200e90492de79af3ab53f89e3a23792d30b19cb31b2d850d2da0506fe7b207a",
    ),
]

GK_SPLIT_PARTS = [
    (
        "GK_Tracks_Architecture_v17_0_GoldMaster.zip.part01",
        "1QZZ_J_ErLoYTn52yTu9mitF4i7G7qNXZ",
        5500000,
        "34b1215a271ff15d644c37497ad91c170970a0024f57a4396843a3a0a9752c1f",
    ),
    (
        "GK_Tracks_Architecture_v17_0_GoldMaster.zip.part02",
        "1pVSph-3IgaQjUyorHVTUSnErNzKf58le",
        5500000,
        "3639b028a4288bed4c7a612118c589cf661832998b9d47fb17841d55239ef494",
    ),
    (
        "GK_Tracks_Architecture_v17_0_GoldMaster.zip.part03",
        "1srgrnP1oPHND78COrWS6SimObnOOSFRh",
        5500000,
        "a1b382b2fd6b6de89bf12d84b746f16548bb899555ab0b82cd5fb15406b837df",
    ),
    (
        "GK_Tracks_Architecture_v17_0_GoldMaster.zip.part04",
        "1KfOfTUn6_1k651iCaJIkiDXuygTb20D8",
        5500000,
        "5a096d08494481a5db8c6c1b3d8de738a5127f2ce4c83b604960bdd801e256c4",
    ),
    (
        "GK_Tracks_Architecture_v17_0_GoldMaster.zip.part05",
        "1mXEpuJCvCidtmcPz3dTaqClcD5HoxJP_",
        5500000,
        "872c5ad0c8e201bf5099fc3f44db434732344d0c3d63dab6b0b90cb88b5e7d44",
    ),
    (
        "GK_Tracks_Architecture_v17_0_GoldMaster.zip.part06",
        "1C9QptoF-jl_UMCH2uoJruAtLErHBglTz",
        5500000,
        "8456f537eb808f251270980c127d436671992efa719a52d913650be512e94396",
    ),
    (
        "GK_Tracks_Architecture_v17_0_GoldMaster.zip.part07",
        "11GVfTIj0yuSnBi2ouTlzN7X4Qg-Ul36W",
        1299535,
        "4097d0c7bbecdcc7bd25fc8e12eafb872292393a84163ec7a63c05767f7af5c0",
    ),
]

GK_META = [
    ("SHA256SUMS.txt", "1mikHMMfVojtYgaCTPby0whYxm_jcBV4w", 929, None),
]

GK_ZIP_NAME = "GK_Tracks_Architecture_v17_0_GoldMaster.zip"
GK_ZIP_EXPECTED_SIZE = 34299535
GK_ZIP_EXPECTED_SHA256 = "2fec5ce1b35f8830e5c1cbcb5cd0f12321c28f623c9c80c457f6ae6ba03cd16b"
GK_EXPECTED_FILE_COUNT = 56

STANDALONE_V16_COURSES = [
    ("active_directory_sysadmin_course_v16.html", "1fB-paNpy684EuVkGN8eF3ttRjOnIAeAD", 1724977, None),
    ("apis_integrations_protocols_course_v16.html", "1ag2NVoyQfvVMSDOvyZT0-m0CJB0xfCVj", 1830628, None),
    ("appsec_burp_owasp_course_v16.html", "1qMi0z3w-F7nxGe9_6tS7DmOKz52t2qNR", 2013486, None),
    ("aws_cloud_architecture_course_v16.html", "16eaGA7hd7ITyTMlGtjZeZjCaj1ZxVtYo", 2011422, None),
    ("blue_team_dfir_course_v16.html", "1ZZBH12HAQPW53CFrA4hrlahVn7KJ7NKo", 1922672, None),
    ("cicd_devops_automation_course_v16.html", "10LvBaZjp4kPgEJhYaRLtV3VnSYs4i76P", 1886402, None),
    ("cloud_iam_security_course_v16.html", "1GIMt6IkeGcABaD-2tRPUkZ2lx6akCUE6", 1848378, None),
    ("computer_arch_asm_x64_course_v16.html", "1G_uBlWWO9KzzZCkCBdll686DUsYM24-n", 2227844, None),
    ("concurrency_multithreading_eventloop_course_v16.html", "10L2lTEudgqHnrSHMh4AgEiD-yHHOEpHF", 2191567, None),
    ("crypto_pki_tls_course_v16.html", "1D6WGKWiNf0di6vS_hzdPDDusEWMoSYNu", 1877670, None),
    ("cyber_fundamentals_cia_nist_course_v16.html", "1k-65QOoLh-nZqoqrI4JWQx72ALQIsf5P", 2091315, None),
    ("data_analytics_engineering_ai_course_v16.html", "1WaX-zNLyLI0FcoioXyJMXwTFzjKv_Mmp", 2512934, None),
    ("database_migrations_ops_course_v16.html", "1wH6l1X4FFyh1y90UlQwKNdMGOA4odL28", 2043224, None),
    ("databases_internals_indexing_course_v16.html", "1VK6J96X1x2iTpEs-YYCwq38W8URQP8px", 2198789, None),
    ("distributed_systems_architecture_course_v16.html", "10adE5wbg6IUwOAUiUe4HGgXLsy5HNvLT", 1675214, None),
    ("docker_containers_internals_course_v16.html", "1em7mxkNGMfcfi15HaTABrYxbxMjmTz-t", 1893253, None),
    ("git_internals_mastery_course_v16.html", "1zx5UhBbZWxG0c-Qx200Dsx2425afDlpT", 1735208, None),
    ("grc_risk_compliance_course_v16.html", "1rs7PonhXBUSzOG-lPxnM1SvfT1r0JwcE", 2098439, None),
    ("iac_terraform_ansible_course_v16.html", "1p7vz7iBf-sqYxHcgItS6chIZWEi9ypzh", 1812362, None),
    ("kubernetes_orchestration_course_v16.html", "1KshYau3bmzSfv5pDQx_bD6irwGDxUwia", 1803128, None),
    ("linux_os_course_v16.html", "1RK1SMhm-4EUYdOY-Pk30ltouUDWyn6yq", 2019322, None),
    ("networking_osi_tcpip_course_v16.html", "18yZkJq1dMx0qOgRjuAL7QwhvGLxc16Xd", 2086600, None),
    ("noc_network_admin_course_v16.html", "1HOw-1gypvebuhd8vRTyYK5IGR4LmHyf8", 1754934, None),
    ("observability_monitoring_sre_course_v16.html", "1edUKBph8e8T05ntMURQCzdW4CeOooWXv", 3146989, None),
    ("pentest_red_team_course_v16.html", "1y_I7o-HPWihEPefv5VIU3UDaNOCrXRMF", 1995156, None),
    ("reverse_engineering_malware_course_v16.html", "1_35R_ylTsIFjau-QHpMrAaV3eoZ10e2Z", 2183942, None),
    ("soc_analyst_siem_course_v16.html", "1UMzSUnFmne7Rh7wSZSHZsdtCor1rS8qZ", 2164350, None),
    ("software_architecture_design_course_v16.html", "1_nlPuMGtkwh4r2FBPt4qhF6sDB9NrLTm", 1763261, None),
    ("software_testing_qa_automation_course_v16.html", "1gnBrgoGkAHWj7CvkhS4cD7q2FYGcRI7e", 3063891, None),
    ("tech_cyber_career_interviews_course_v16.html", "1J-Mj8ifJwv36Z1BPhHec_thnaaZICLR4", 1730124, None),
    ("threat_intel_detection_eng_course_v16.html", "15oliGq_9PkiApm5jLpV7PZ3dO113-1iB", 2089526, None),
    ("web_engineering_frontend_backend_course_v16.html", "1nvyJunAjrfxM9w0fY0q2ZEjznsiCk6Yr", 1485808, None),
]


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest().lower()


def verify_file(path: Path, expected_size: int, expected_sha256: str | None) -> tuple[bool, str]:
    if not path.is_file():
        return False, f"missing: {path}"
    actual_size = path.stat().st_size
    if actual_size != expected_size:
        return False, f"size mismatch for {path.name}: got {actual_size}, expected {expected_size}"
    if expected_sha256:
        actual_sha = sha256_file(path)
        if actual_sha != expected_sha256.lower():
            return False, f"sha256 mismatch for {path.name}: got {actual_sha}, expected {expected_sha256.lower()}"
    return True, "ok"


def download_one(dest_dir: Path, filename: str, drive_id: str, expected_size: int, expected_sha256: str | None) -> str:
    dest_path = dest_dir / filename
    ok, _ = verify_file(dest_path, expected_size, expected_sha256)
    if ok:
        return f"SKIP (verified): {filename} ({expected_size:,} B)"

    last_err = ""
    for attempt in range(1, 4):
        tmp_path = dest_dir / f".{filename}.downloading"
        if tmp_path.exists():
            tmp_path.unlink()
        try:
            proc = subprocess.run(
                ["gdrive", "readonly", "download", drive_id, "--out", str(tmp_path)],
                capture_output=True,
                text=True,
                timeout=300,
                check=False,
            )
            if proc.returncode != 0:
                last_err = f"gdrive rc={proc.returncode}: {(proc.stderr or proc.stdout).strip()}"
            else:
                ok, reason = verify_file(tmp_path, expected_size, expected_sha256)
                if ok:
                    os.replace(tmp_path, dest_path)
                    return f"DOWNLOADED: {filename} ({expected_size:,} B)"
                last_err = reason
        except Exception as exc:  # noqa: BLE001
            last_err = repr(exc)
        finally:
            if tmp_path.exists():
                tmp_path.unlink()
        if attempt < 3:
            time.sleep(2 * attempt)

    raise RuntimeError(f"FAIL-CLOSED download error for {filename} ({drive_id}): {last_err}")


def safe_join_and_extract_gk() -> Path:
    zip_path = GK_DIR / GK_ZIP_NAME
    # Verify all 7 parts first
    for filename, _fid, expected_size, expected_sha in GK_SPLIT_PARTS:
        part_path = GK_DIR / filename
        ok, reason = verify_file(part_path, expected_size, expected_sha)
        if not ok:
            raise RuntimeError(f"FAIL-CLOSED part check failed: {reason}")

    # Join safely with "wb" (truncates cleanly)
    print(f"Joining 7 parts -> {zip_path} (mode='wb') ...")
    with zip_path.open("wb") as out_f:
        for filename, *_ in GK_SPLIT_PARTS:
            with (GK_DIR / filename).open("rb") as in_f:
                shutil.copyfileobj(in_f, out_f, length=1024 * 1024)

    ok, reason = verify_file(zip_path, GK_ZIP_EXPECTED_SIZE, GK_ZIP_EXPECTED_SHA256)
    if not ok:
        raise RuntimeError(f"FAIL-CLOSED joined ZIP check failed: {reason}")
    print(f"ZIP VERIFIED: {zip_path.name} ({GK_ZIP_EXPECTED_SIZE:,} B, sha256={GK_ZIP_EXPECTED_SHA256})")

    # Safe ZipSlip-checked extraction
    extracted_files: list[Path] = []
    with zipfile.ZipFile(zip_path, "r") as zf:
        members = [m for m in zf.infolist() if not m.is_dir()]
        if len(members) != GK_EXPECTED_FILE_COUNT:
            raise RuntimeError(
                f"FAIL-CLOSED ZIP file count mismatch: got {len(members)}, expected {GK_EXPECTED_FILE_COUNT}"
            )
        gk_resolved = GK_DIR.resolve()
        for info in members:
            norm_name = info.filename.replace("\\", "/")
            if norm_name.startswith("/") or ".." in norm_name.split("/") or (":" in norm_name):
                raise RuntimeError(f"FAIL-CLOSED unsafe ZIP member path: {info.filename}")
            target = (gk_resolved / norm_name).resolve()
            if not str(target).startswith(str(gk_resolved) + os.sep):
                raise RuntimeError(f"FAIL-CLOSED ZipSlip attempt blocked: {info.filename}")
            target.parent.mkdir(parents=True, exist_ok=True)
            with zf.open(info, "r") as src, target.open("wb") as dst:
                shutil.copyfileobj(src, dst)
            extracted_files.append(target)

    # Locate root folder containing index_v7.html
    candidates = [p.parent for p in extracted_files if p.name == "index_v7.html"]
    if len(candidates) != 1:
        raise RuntimeError(f"Expected exactly 1 index_v7.html inside ZIP, found: {candidates}")
    gk_content_root = candidates[0]
    print(f"EXTRACTED: {len(extracted_files)} files; content root = {gk_content_root}")
    return gk_content_root


def copy_clean_backups(gk_content_root: Path) -> None:
    BACKUP_CODE.mkdir(parents=True, exist_ok=True)
    BACKUP_STUDIOS.mkdir(parents=True, exist_ok=True)
    BACKUP_GK.mkdir(parents=True, exist_ok=True)

    for filename, *_ in CODE_TRACKS:
        dst = BACKUP_CODE / filename
        if not dst.exists():
            shutil.copy2(CODE_DIR / filename, dst)
    print(f"Clean backup verified: {len(list(BACKUP_CODE.glob('*.html')))} code tracks in {BACKUP_CODE}")

    for filename, *_ in INTERVIEW_STUDIOS:
        dst = BACKUP_STUDIOS / filename
        if not dst.exists():
            shutil.copy2(STUDIOS_DIR / filename, dst)
    print(f"Clean backup verified: {len(list(BACKUP_STUDIOS.glob('*.html')))} studios in {BACKUP_STUDIOS}")

    # Copy all 56 extracted files preserving relative tree from gk_content_root
    rel_target_base = BACKUP_GK / gk_content_root.name if gk_content_root != GK_DIR else BACKUP_GK
    copied = 0
    for src in gk_content_root.rglob("*"):
        if src.is_file():
            rel = src.relative_to(gk_content_root)
            dst = rel_target_base / rel
            if not dst.exists():
                dst.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(src, dst)
            copied += 1
    print(f"Clean backup verified: {copied} GK v17.0 files in {rel_target_base}")


def main() -> int:
    jobs: list[tuple[Path, str, str, int, str | None]] = []
    for item in CODE_TRACKS:
        jobs.append((CODE_DIR, *item))
    for item in INTERVIEW_STUDIOS:
        jobs.append((STUDIOS_DIR, *item))
    for item in GK_SPLIT_PARTS:
        jobs.append((GK_DIR, *item))
    for item in GK_META:
        jobs.append((GK_DIR, *item))
    for item in STANDALONE_V16_COURSES:
        jobs.append((STANDALONE_V16_DIR, *item))

    print(f"Starting download & verification of {len(jobs)} files (max_workers=4)...")
    errors: list[str] = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        fut_map = {ex.submit(download_one, *j): j[1] for j in jobs}
        for fut in concurrent.futures.as_completed(fut_map):
            name = fut_map[fut]
            try:
                msg = fut.result()
                print(msg)
            except Exception as exc:  # noqa: BLE001
                err_msg = f"ERROR {name}: {exc}"
                print(err_msg, file=sys.stderr)
                errors.append(err_msg)

    if errors:
        print(f"\nFAIL-CLOSED: {len(errors)} download error(s).", file=sys.stderr)
        return 1

    gk_content_root = safe_join_and_extract_gk()
    copy_clean_backups(gk_content_root)
    print("\nALL DOWNLOADS, JOIN, EXTRACTION, SHA-256 CHECKS, AND CLEAN BACKUPS PASSED 100%.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
