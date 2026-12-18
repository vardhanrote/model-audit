import json
from pathlib import Path


class ReportLoader:

    def __init__(self, report_dir="reports"):
        self.report_dir = Path(report_dir)

    def load(self, filename):

        path = self.report_dir / filename

        if not path.exists():
            return {
                "available": False,
                "data": None,
                "reason": "Report not found"
            }

        try:
            with open(path, "r", encoding="utf-8") as file:
                data = json.load(file)

            if not isinstance(data, dict):
                raise ValueError("Expected a JSON object")

            return {
                "available": True,
                "data": data,
                "reason": None
            }

        except (json.JSONDecodeError, OSError, ValueError) as error:

            return {
                "available": False,
                "data": None,
                "reason": str(error)
            }

    def load_all(self, filenames):

        reports = {}

        for name in filenames:
            reports[name] = self.load(name)

        return reports