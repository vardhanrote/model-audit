from modelaudit.reporting.engine import ReportingEngine


if __name__ == "__main__":

    engine = ReportingEngine(
        report_dir="reports"
    )

    result = engine.run()

    engine.print_summary(result)