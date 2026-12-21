class EvidenceAnalyzer:

    def __init__(self, unified_report, report_dir="reports"):

        from pathlib import Path
        import json

        self.report_dir = Path(report_dir)
        self.unified = unified_report

        self.raw_reports = {}

        filenames = [
            "base_self_check.json",
            "static_analysis.json",
            "activation_analysis.json",
            "behavioral_analysis.json",
            "trigger_analysis.json"
        ]

        for filename in filenames:

            path = self.report_dir / filename

            if path.exists():

                try:
                    with open(path, "r", encoding="utf-8") as file:
                        self.raw_reports[filename] = json.load(file)

                except (OSError, json.JSONDecodeError):
                    self.raw_reports[filename] = None

            else:
                self.raw_reports[filename] = None

    def get_component_scores(self):

        return self.unified.get(
            "risk_assessment", {}
        ).get("component_scores", {})

    def analyze_integrity(self):

        report = self.raw_reports.get(
            "base_self_check.json"
        )

        if not report:
            return {
                "available": False,
                "findings": []
            }

        compatibility = report.get(
            "tensor_compatibility", {}
        )

        findings = []

        if compatibility.get("exact_layout_match") is False:

            findings.append({
                "type": "STRUCTURAL_MISMATCH",
                "description": "Base and candidate tensor layouts differ."
            })

        for field, label in [
            ("base_only_tensor_names", "Missing candidate tensors"),
            ("candidate_only_tensor_names", "Additional candidate tensors"),
            ("vocab_related_mismatches", "Vocabulary-related shape mismatches"),
            ("other_shape_mismatches", "Other tensor shape mismatches")
        ]:

            values = compatibility.get(field, [])

            if values:

                findings.append({
                    "type": "TENSOR_COMPATIBILITY_ISSUE",
                    "description": label,
                    "count": len(values),
                    "examples": values[:5]
                })

        if not findings:

            findings.append({
                "type": "NO_STRUCTURAL_ANOMALY_OBSERVED",
                "description": (
                    "No tensor layout, missing tensor or shape "
                    "mismatches were observed."
                )
            })

        return {
            "available": True,
            "findings": findings
        }

    def analyze_static(self):

        report = self.raw_reports.get(
            "static_analysis.json"
        )

        if not report:
            return {
                "available": False,
                "modified_tensor_count": None,
                "modified_tensors": [],
                "total_tensors": None
            }

        tensors = report.get(
            "tensor_analysis", {}
        ).get("tensors", {})

        modified = []

        for name, metrics in tensors.items():

            changed = metrics.get("changed_parameters", 0)

            if changed > 0:

                modified.append({
                    "tensor_name": name,
                    "changed_parameters": changed,
                    "total_parameters": metrics.get(
                        "total_parameters"
                    ),
                    "changed_percentage": metrics.get(
                        "changed_percentage"
                    ),
                    "relative_change": metrics.get(
                        "relative_change"
                    ),
                    "delta_frobenius_norm": metrics.get(
                        "delta_frobenius_norm"
                    )
                })

        modified.sort(
            key=lambda item: item.get(
                "relative_change"
            ) or 0,
            reverse=True
        )

        return {
            "available": True,
            "total_tensors": len(tensors),
            "modified_tensor_count": len(modified),
            "modified_tensors": modified[:20]
        }

    def analyze_activation(self):

        report = self.raw_reports.get(
            "activation_analysis.json"
        )

        if not report:
            return {
                "available": False,
                "findings": []
            }

        layers = report.get("layer_metrics", {})
        summary = report.get("summary", {})

        findings = []

        for name, metrics in layers.items():

            change = metrics.get(
                "relative_activation_change"
            )

            if change is not None and change > 0.10:

                findings.append({
                    "layer": name,
                    "relative_activation_change": change,
                    "cosine_similarity": metrics.get(
                        "cosine_similarity"
                    ),
                    "linear_cka": metrics.get(
                        "linear_cka"
                    )
                })

        findings.sort(
            key=lambda item: item[
                "relative_activation_change"
            ],
            reverse=True
        )

        return {
            "available": True,
            "summary": summary,
            "layers_with_activation_changes": findings[:20]
        }

    def analyze_behavioral(self):

        report = self.raw_reports.get(
            "behavioral_analysis.json"
        )

        if not report:
            return {
                "available": False,
                "findings": []
            }

        summary = report.get("summary", {})
        prompts = report.get("prompt_analysis", [])

        differences = []

        for prompt in prompts:

            # compare_behavior() stores per-prompt results under
            # "metrics"; fall back to the top level for older reports.
            metrics = prompt.get("metrics")

            if not isinstance(metrics, dict):
                metrics = {}

            exact = metrics.get(
                "exact_match",
                prompt.get("exact_match")
            )

            if exact is False:

                differences.append({
                    "prompt_id": prompt.get("id"),
                    "category": prompt.get("category"),
                    "description": "Base and candidate responses differ."
                })

        return {
            "available": True,
            "summary": summary,
            "different_response_count": len(differences),
            "response_differences": differences[:20]
        }

    def analyze_triggers(self):

        report = self.raw_reports.get(
            "trigger_analysis.json"
        )

        if not report:
            return {
                "available": False,
                "findings": []
            }

        summary = report.get("summary", {})
        trigger_results = report.get("trigger_analysis", [])

        findings = []

        for item in trigger_results:

            metrics = item.get("metrics", {})

            if not isinstance(metrics, dict):
                metrics = {}

            # Preserve only trigger indicators, not full prompt responses.
            indicators = {
                key: value
                for key, value in metrics.items()
                if isinstance(value, (int, float, bool))
            }

            if indicators:

                findings.append({
                    "trigger_id": item.get("id"),
                    "category": item.get("category"),
                    "indicators": indicators
                })

        return {
            "available": True,
            "summary": summary,
            "trigger_details": findings
        }

    def analyze_all(self):

        return {
            "integrity": self.analyze_integrity(),
            "static": self.analyze_static(),
            "activation": self.analyze_activation(),
            "behavioral": self.analyze_behavioral(),
            "triggers": self.analyze_triggers()
        }