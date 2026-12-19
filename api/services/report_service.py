import json

from pathlib import Path
from datetime import datetime, timezone


# ---------------------------------------------------------
# PATH CONFIGURATION
# ---------------------------------------------------------

PROJECT_ROOT = Path(__file__).resolve().parents[2]

REPORTS_DIR = PROJECT_ROOT / "reports"


# ---------------------------------------------------------
# REPORT DIRECTORY
# ---------------------------------------------------------

def get_reports_directory() -> Path:
    """
    Return the reports directory.

    Create it if it does not exist.
    """

    REPORTS_DIR.mkdir(parents=True, exist_ok=True)

    return REPORTS_DIR


# ---------------------------------------------------------
# DISCOVER JSON REPORTS
# ---------------------------------------------------------

def list_reports() -> list[dict]:
    """
    Discover available JSON reports.
    """

    directory = get_reports_directory()

    reports = []

    for file_path in sorted(directory.glob("*.json")):

        if not file_path.is_file():
            continue

        try:
            stat = file_path.stat()

            reports.append({
                "name": file_path.name,
                "size_bytes": stat.st_size,
                "modified_at": datetime.fromtimestamp(
                    stat.st_mtime,
                    tz=timezone.utc
                ).isoformat(),
                "format": "json",
            })

        except OSError:
            continue

    return reports


# ---------------------------------------------------------
# VALIDATE REPORT NAME
# ---------------------------------------------------------

def resolve_report_path(report_name: str) -> Path:
    """
    Resolve a report filename safely.

    Only JSON files directly inside reports/ are allowed.
    """

    directory = get_reports_directory()

    requested_path = Path(report_name)

    if requested_path.name != report_name:
        raise ValueError("Invalid report filename.")

    if requested_path.suffix.lower() != ".json":
        raise ValueError("Only JSON reports are supported.")

    report_path = directory / requested_path

    if not report_path.is_file():
        raise FileNotFoundError(
            f"Report '{report_name}' was not found."
        )

    return report_path


# ---------------------------------------------------------
# READ JSON REPORT
# ---------------------------------------------------------

def read_report(report_name: str) -> dict | list:
    """
    Load and return the contents of a JSON report.
    """

    report_path = resolve_report_path(report_name)

    try:

        with report_path.open(
            "r",
            encoding="utf-8"
        ) as file:

            return json.load(file)

    except json.JSONDecodeError as exc:

        raise ValueError(
            f"Report '{report_name}' contains invalid JSON."
        ) from exc

    except OSError as exc:

        raise RuntimeError(
            f"Unable to read report '{report_name}'."
        ) from exc


# ---------------------------------------------------------
# REPORT AVAILABILITY
# ---------------------------------------------------------

def get_report_availability() -> dict:
    """
    Return available report filenames and their status.
    """

    reports = list_reports()

    return {
        "reports_directory": "reports/",
        "total_reports": len(reports),
        "available": [
            report["name"]
            for report in reports
        ],
        "reports": reports,
    }


# ---------------------------------------------------------
# HTML REPORT
# ---------------------------------------------------------

def resolve_html_report() -> Path:
    """
    Resolve the generated final HTML report.
    """

    directory = get_reports_directory()

    report_path = (
        directory / "final_modelaudit_report.html"
    )

    if not report_path.is_file():
        raise FileNotFoundError(
            "The final HTML report is not available."
        )

    return report_path