import { useEffect, useState } from "react";

import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  CircleAlert,
  ClipboardCheck,
  FileCode2,
  FileText,
  Fingerprint,
  FlaskConical,
  Layers3,
  ShieldCheck,
  TriangleAlert,
  RefreshCw,
  ExternalLink,
  Download,
  X,
} from "lucide-react";

import {
  getReports,
  getFinalAssessment,
  getReport,
  getHtmlReportUrl,
} from "../services/api";


const evidenceConfiguration = [
  {
    id: "01",
    name: "Integrity Analysis",
    description: "Tensor compatibility and checkpoint structure",
    key: "integrity",
    icon: Fingerprint,
  },
  {
    id: "02",
    name: "Static Weight Analysis",
    description: "Parameter-level differences and weight anomalies",
    key: "static",
    icon: Layers3,
  },
  {
    id: "03",
    name: "Activation Analysis",
    description: "Internal representation and activation drift",
    key: "activation",
    icon: Activity,
  },
  {
    id: "04",
    name: "Behavioral Analysis",
    description: "Output consistency and behavioral drift",
    key: "behavioral",
    icon: ClipboardCheck,
  },
  {
    id: "05",
    name: "Trigger Analysis",
    description: "Canary-based trigger and backdoor probing",
    key: "triggers",
    icon: ShieldCheck,
  },
];


function SectionHeading({ index, eyebrow, title, description }) {
  return (
    <div className="reports-section-heading">
      <div className="reports-section-index">{index}</div>

      <div>
        <span className="reports-eyebrow">{eyebrow}</span>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
    </div>
  );
}


function formatBytes(bytes) {
  if (!bytes) return "0 KB";

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}


function formatDate(date) {
  if (!date) return "Not available";

  return new Date(date).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}


function formatReportName(name) {
  return name
    .replace(/\.json$/i, "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}


function SectionLoading() {
  return (
    <div className="reports-loading">
      <RefreshCw size={19} className="reports-loading-icon" />
      <span>Retrieving assessment evidence...</span>
    </div>
  );
}


function ReportArtifact({
  icon: Icon,
  title,
  description,
  format,
  action,
  actionLabel,
}) {
  return (
    <div className="reports-artifact">
      <div className="reports-artifact-icon">
        <Icon size={21} strokeWidth={1.6} />
      </div>

      <div className="reports-artifact-content">
        <h3>{title}</h3>
        <p>{description}</p>
      </div>

      <span className="reports-format">{format}</span>

      <button
        className="reports-artifact-action"
        onClick={action}
        type="button"
      >
        {actionLabel}
        <ExternalLink size={14} />
      </button>
    </div>
  );
}


export default function Reports() {
  const [assessment, setAssessment] = useState(null);
  const [reports, setReports] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedReport, setSelectedReport] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");


  // --------------------------------------------------
  // LOAD LIVE BACKEND DATA
  // --------------------------------------------------

  async function loadReports() {
    setLoading(true);
    setError("");

    try {
      const [reportList, finalAssessment] = await Promise.all([
        getReports(),
        getFinalAssessment(),
      ]);

      setReports(reportList.reports || []);
      setAssessment(finalAssessment);

    } catch (err) {
      console.error("Unable to load reports:", err);

      setError(
        err.message || "Unable to retrieve ModelAudit reports."
      );

    } finally {
      setLoading(false);
    }
  }


  useEffect(() => {
    let cancelled = false;

    async function fetchInitialReports() {
      try {
        const [reportList, finalAssessment] = await Promise.all([
          getReports(),
          getFinalAssessment(),
        ]);

        if (cancelled) return;

        setReports(reportList.reports || []);
        setAssessment(finalAssessment);

      } catch (err) {
        if (cancelled) return;

        console.error("Unable to load reports:", err);

        setError(
          err.message || "Unable to retrieve ModelAudit reports."
        );

      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchInitialReports();

    return () => {
      cancelled = true;
    };
  }, []);


  // --------------------------------------------------
  // REPORT DATA — LIVE BACKEND JSON MAPPING
  // --------------------------------------------------

  const overall = assessment?.overall_assessment || {};

  const evidence =
    assessment?.primary_candidate_evidence || {};

  const experiments =
    assessment?.supplementary_experiments || {};

  const localization =
    experiments.localization_experiment || {};

  const mitigation =
    experiments.mitigation_validation_experiment || {};

  const limitations =
    assessment?.limitations || [];

  const metadata =
    assessment?.report_metadata || {};


  // Overall assessment

  const riskScore = overall.risk_score ?? 0;

  const classification =
    overall.classification ?? "UNKNOWN";

  const evidenceCoverage =
    overall.evidence_coverage ?? 0;

  const interpretation =
    overall.interpretation ?? "";


  // Integrity analysis

  const integrity = evidence.integrity || {};

  const integrityDetail =
    `${integrity.matching_tensor_count ?? 0}/` +
    `${integrity.base_tensor_count ?? 0} tensors matched`;

  const exactLayoutMatch =
    integrity.exact_layout_match === true;


  // Static analysis

  const staticAnalysis = evidence.static || {};

  const staticDetail =
    `${staticAnalysis.modified_tensor_count ?? 0} modified tensors`;


  // Activation analysis

  const activation = evidence.activation || {};

  const activationSummary =
    activation.summary || {};


  // Behavioral analysis

  const behavioral = evidence.behavioral || {};

  const behavioralSummary =
    behavioral.summary || {};


  // Trigger analysis

  const triggers = evidence.triggers || {};

  const triggerSummary =
    triggers.summary || {};


  // Evidence availability

  const availableEvidence = evidenceConfiguration.filter(
    (item) => evidence[item.key]?.available === true
  );


  const availableEvidenceCount =
    availableEvidence.length;

  const totalEvidenceCount =
    evidenceConfiguration.length;


  const evidenceDetails = {
    integrity: integrityDetail,

    static: staticDetail,

    activation:
      `${activationSummary.prompts_analyzed ?? 0} prompts · ` +
      `${activationSummary.layers_analyzed ?? 0} layer states`,

    behavioral:
      `${behavioralSummary.prompts_evaluated ?? 0} prompts evaluated`,

    triggers:
      `${triggerSummary.triggers_evaluated ?? 0} probes evaluated`,
  };


  // Supplementary localization experiment

  const localizationSummary =
    localization.summary || {};

  const localizationMetrics =
    localization.metrics || {};

  const localizationAvailable =
    localization.available === true;

  const modifiedLayersDetected =
    localizationSummary.modified_layers_detected ?? 0;

  const localizationF1 =
    localizationMetrics.f1_score ?? 0;


  // Supplementary mitigation experiment

  const mitigationSummary =
    mitigation.summary || {};

  const mitigationAvailable =
    mitigation.available === true;

  const mitigationPrompts =
    mitigationSummary.prompts_evaluated ?? 0;

  const mitigationExactMatch =
    mitigationSummary.exact_match_percentage ?? 0;


  // --------------------------------------------------
  // REPORT PREVIEW
  // --------------------------------------------------

  async function openReportPreview(reportName) {
    setSelectedReport(null);
    setPreviewLoading(true);
    setPreviewError("");

    try {
      const response = await getReport(reportName);

      setSelectedReport({
        name: reportName,
        data: response.data,
      });

    } catch (err) {
      setPreviewError(err.message);
    } finally {
      setPreviewLoading(false);
    }
  }


  function openHtmlReport() {
    window.open(
      getHtmlReportUrl(),
      "_blank",
      "noopener,noreferrer"
    );
  }


  // --------------------------------------------------
  // LOADING STATE
  // --------------------------------------------------

  if (loading) {
    return (
      <main className="reports-page">
        <header className="reports-header">
          <div>
            <div className="reports-breadcrumb">
              MODEL AUDIT <span>/</span> REPORTING
            </div>

            <h1>Reports & Evidence</h1>
          </div>
        </header>

        <SectionLoading />
      </main>
    );
  }


  // --------------------------------------------------
  // ERROR STATE
  // --------------------------------------------------

  if (error) {
    return (
      <main className="reports-page">
        <header className="reports-header">
          <div>
            <div className="reports-breadcrumb">
              MODEL AUDIT <span>/</span> REPORTING
            </div>

            <h1>Reports & Evidence</h1>
          </div>
        </header>

        <div className="reports-error">
          <CircleAlert size={25} />

          <div>
            <h3>Unable to retrieve assessment data</h3>
            <p>{error}</p>

            <button
              type="button"
              onClick={loadReports}
              className="reports-retry-button"
            >
              <RefreshCw size={15} />
              Retry connection
            </button>
          </div>
        </div>
      </main>
    );
  }


  // --------------------------------------------------
  // MAIN PAGE
  // --------------------------------------------------

  return (
    <main className="reports-page">

      {/* PAGE HEADER */}

      <header className="reports-header">
        <div>
          <div className="reports-breadcrumb">
            MODEL AUDIT <span>/</span> REPORTING
          </div>

          <div className="reports-title-row">
            <div>
              <span className="reports-eyebrow">
                ASSESSMENT ARCHIVE · 09
              </span>

              <h1>Reports & Evidence</h1>

              <p>
                A consolidated record of checkpoint integrity,
                behavioral consistency, and model inspection evidence.
              </p>
            </div>

            <div className="reports-header-stamp">
              <FileText size={19} />

              <span>RESEARCH RECORD</span>

              <strong>MA–001</strong>
            </div>
          </div>
        </div>
      </header>


      {/* ASSESSMENT SUMMARY */}

      <section className="reports-assessment">

        <div className="reports-assessment-main">

          <div className="reports-eyebrow">
            FINAL MODEL ASSESSMENT
          </div>

          <div className="reports-score-row">

            <div className="reports-score">
              {Number(riskScore).toFixed(1)}
            </div>

            <div className="reports-score-context">

              <span className="reports-classification">
                {classification}
              </span>

              <p>Overall risk classification</p>

            </div>
          </div>

          <div className="reports-score-note">
            <CheckCircle2 size={16} />

            {interpretation ||
              "Assessment interpretation is available in the final report."}
          </div>

        </div>


        <div className="reports-assessment-side">

          <div className="reports-side-metric">

            <span>Evidence coverage</span>

            <strong>
              {Number(evidenceCoverage).toFixed(1)}%
            </strong>

            <div className="reports-progress">
              <span
                style={{
                  width: `${Math.min(
                    100,
                    Number(evidenceCoverage)
                  )}%`,
                }}
              />
            </div>

          </div>


          <div className="reports-side-metric">

            <span>Evidence sources</span>

            <strong>
              {availableEvidenceCount.toString().padStart(2, "0")}

              <small>
                {" "}/ {String(totalEvidenceCount).padStart(2, "0")}
              </small>
            </strong>

            <p>Primary analysis components</p>

          </div>


          <div className="reports-side-metric">

            <span>Checkpoint structure</span>

            <strong className="reports-structure-status">

              {exactLayoutMatch
                ? "MATCHED"
                : "DIFFERENT"}

            </strong>

            <p>Base and candidate tensor layouts</p>

          </div>

        </div>

      </section>


      {/* IMPORTANT INTERPRETATION */}

      <section className="reports-interpretation">

        <div className="reports-interpretation-icon">
          <TriangleAlert size={20} />
        </div>

        <div>

          <span className="reports-eyebrow">
            INTERPRETATION NOTE
          </span>

          <p>
            {interpretation ||
              "The assessment must be interpreted within the limitations of the evaluated tests."}
          </p>

        </div>

      </section>


      {/* EVIDENCE REGISTER */}

      <section className="reports-section">

        <SectionHeading
          index="01"
          eyebrow="EVIDENCE REGISTER"
          title="Primary assessment evidence"
          description="The five analysis components contributing to the unified assessment."
        />


        <div className="reports-evidence-list">

          {evidenceConfiguration.map((item) => {

            const Icon = item.icon;

            const available =
              evidence[item.key]?.available === true;

            return (

              <div
                className="reports-evidence-row"
                key={item.key}
              >

                <span className="reports-evidence-number">
                  {item.id}
                </span>


                <div className="reports-evidence-icon">
                  <Icon size={19} strokeWidth={1.6} />
                </div>


                <div className="reports-evidence-description">

                  <h3>{item.name}</h3>

                  <p>{item.description}</p>

                </div>


                <div className="reports-evidence-detail">
                  {evidenceDetails[item.key] || "No evidence available"}
                </div>


                <div
                  className="reports-evidence-available"
                  data-available={available}
                >

                  {available ? (
                    <>
                      <CheckCircle2 size={15} />
                      Available
                    </>
                  ) : (
                    <>
                      <CircleAlert size={15} />
                      Missing
                    </>
                  )}

                </div>

              </div>

            );

          })}

        </div>

      </section>


      {/* SUPPLEMENTARY EXPERIMENTS */}

      <section className="reports-section">

        <SectionHeading
          index="02"
          eyebrow="CONTROLLED EXPERIMENTS"
          title="Localization & mitigation"
          description="Supplementary validation experiments, reported separately from the primary candidate assessment."
        />


        <div className="reports-experiment-grid">


          {/* LOCALIZATION */}

          <article className="reports-experiment-card">

            <div className="reports-experiment-top">

              <div className="reports-experiment-icon">
                <FlaskConical size={21} />
              </div>

              <span className="reports-experiment-tag">
                CONTROLLED TEST
              </span>

            </div>


            <h3>Layer localization</h3>

            <p>
              A controlled candidate with known parameter modifications
              was used to evaluate the layer-localization process.
            </p>


            <div className="reports-layer-targets">

              <span>MODIFIED LAYERS DETECTED</span>

              {localizationAvailable ? (

                <div className="reports-layer-chip">

                  <span>LAYERS</span>
                  {modifiedLayersDetected}

                </div>

              ) : (

                <div className="reports-layer-chip">
                  UNAVAILABLE
                </div>

              )}

            </div>


            <div className="reports-experiment-stats">

              <div>
                <span>Changed layers detected</span>

                <strong>
                  {modifiedLayersDetected}
                </strong>
              </div>

              <div>
                <span>Localization F1</span>

                <strong>
                  {Number(localizationF1).toFixed(2)}
                </strong>
              </div>

            </div>


            <div className="reports-experiment-foot">

              {localizationAvailable ? (
                <>
                  <CheckCircle2 size={15} />
                  Controlled localization test completed
                </>
              ) : (
                <>
                  <CircleAlert size={15} />
                  Localization evidence unavailable
                </>
              )}

            </div>

          </article>


          {/* MITIGATION */}

          <article className="reports-experiment-card">

            <div className="reports-experiment-top">

              <div className="reports-experiment-icon">
                <ShieldCheck size={21} />
              </div>

              <span className="reports-experiment-tag">
                CONTROLLED TEST
              </span>

            </div>


            <h3>Mitigation validation</h3>

            <p>
              Selected layers were restored from the base checkpoint.
              The resulting model was evaluated separately for behavioral
              consistency against the base model.
            </p>


            <div className="reports-mitigation-result">

              <span>BEHAVIORAL EXACT MATCH</span>

              <div>

                {mitigationAvailable &&
                mitigationExactMatch === 100 ? (
                  <CheckCircle2 size={19} />
                ) : (
                  <CircleAlert size={19} />
                )}

                <strong>
                  {mitigationAvailable
                    ? `${Number(mitigationExactMatch).toFixed(1)}%`
                    : "UNAVAILABLE"}
                </strong>

              </div>

            </div>


            <div className="reports-experiment-stats">

              <div>
                <span>Prompts evaluated</span>

                <strong>
                  {mitigationPrompts}
                </strong>
              </div>

              <div>
                <span>Exact match</span>

                <strong>
                  {Number(mitigationExactMatch).toFixed(1)}%
                </strong>
              </div>

            </div>


            <div className="reports-experiment-foot">

              {mitigationAvailable ? (
                <>
                  <CheckCircle2 size={15} />
                  Mitigation validation available
                </>
              ) : (
                <>
                  <CircleAlert size={15} />
                  Mitigation evidence unavailable
                </>
              )}

            </div>

          </article>

        </div>

      </section>


      {/* REPORT FILES */}

      <section className="reports-section">

        <SectionHeading
          index="03"
          eyebrow="GENERATED ARTIFACTS"
          title="Report archive"
          description="Live report files retrieved from the local ModelAudit reporting engine."
        />


        <div className="reports-archive">

          <div className="reports-archive-header">

            <div>
              <FileCode2 size={19} />
              <span>REPORT OUTPUTS</span>
            </div>

            <span className="reports-archive-location">
              reports/ · {reports.length} JSON files
            </span>

          </div>


          <ReportArtifact
            icon={FileCode2}
            title="Final ModelAudit Report"
            description="Structured assessment, evidence, limitations, and supplementary results."
            format="JSON"
            action={() =>
              openReportPreview("final_modelaudit_report.json")
            }
            actionLabel="Preview"
          />


          <ReportArtifact
            icon={FileText}
            title="Human-Readable Assessment"
            description="Formatted report for reviewing the final ModelAudit findings."
            format="HTML"
            action={openHtmlReport}
            actionLabel="Open report"
          />


          <div className="reports-archive-divider">
            <span>ALL AVAILABLE REPORTS</span>
          </div>


          {reports.map((report) => (

            <div
              className="reports-file-row"
              key={report.name}
            >

              <div className="reports-file-icon">
                <FileCode2 size={18} />
              </div>


              <div className="reports-file-info">

                <h4>{formatReportName(report.name)}</h4>

                <p>
                  {formatBytes(report.size_bytes)}
                  {" · "}
                  Modified {formatDate(report.modified_at)}
                </p>

              </div>


              <button
                type="button"
                className="reports-file-action"
                onClick={() => openReportPreview(report.name)}
                aria-label={`Preview ${report.name}`}
              >
                Preview
                <ArrowUpRight size={15} />
              </button>

            </div>

          ))}


          {reports.length === 0 && (
            <div className="reports-empty">
              No JSON reports are currently available.
            </div>
          )}


          <div className="reports-archive-footer">

            <CircleAlert size={15} />

            <span>
              Files are retrieved directly from the local Python
              reporting engine. The HTML assessment opens in a
              separate browser tab.
            </span>

          </div>

        </div>

      </section>


      {/* REPORT PREVIEW MODAL */}

      {(previewLoading || selectedReport || previewError) && (

        <div
          className="reports-preview-overlay"
          onClick={() => {
            setSelectedReport(null);
            setPreviewError("");
          }}
        >

          <section
            className="reports-preview-modal"
            onClick={(event) => event.stopPropagation()}
          >

            <div className="reports-preview-header">

              <div>
                <span className="reports-eyebrow">
                  REPORT INSPECTOR
                </span>

                <h2>
                  {selectedReport
                    ? formatReportName(selectedReport.name)
                    : "Loading report"}
                </h2>
              </div>


              <button
                type="button"
                onClick={() => {
                  setSelectedReport(null);
                  setPreviewError("");
                }}
                aria-label="Close report preview"
              >
                <X size={20} />
              </button>

            </div>


            {previewLoading && (
              <SectionLoading />
            )}


            {previewError && (
              <div className="reports-preview-error">
                {previewError}
              </div>
            )}


            {selectedReport && (

              <div className="reports-preview-content">

                <pre>
                  {JSON.stringify(
                    selectedReport.data,
                    null,
                    2
                  )}
                </pre>

              </div>

            )}


            {selectedReport && (

              <div className="reports-preview-footer">

                <span>
                  {selectedReport.name}
                </span>

                <button
                  type="button"
                  onClick={() => {
                    const blob = new Blob(
                      [
                        JSON.stringify(
                          selectedReport.data,
                          null,
                          2
                        ),
                      ],
                      { type: "application/json" }
                    );

                    const url = URL.createObjectURL(blob);

                    const anchor = document.createElement("a");

                    anchor.href = url;
                    anchor.download = selectedReport.name;

                    anchor.click();

                    URL.revokeObjectURL(url);
                  }}
                >

                  <Download size={15} />
                  Download JSON

                </button>

              </div>

            )}

          </section>

        </div>

      )}


      {/* LIMITATIONS */}

      <section className="reports-section reports-limitations-section">

        <SectionHeading
          index="04"
          eyebrow="RESEARCH TRANSPARENCY"
          title="Assessment limitations"
          description="The findings must be interpreted within the boundaries of the current evaluation."
        />


        <div className="reports-limitations">

          {limitations.map((limitation, index) => (

            <div
              className="reports-limitation"
              key={index}
            >

              <span>
                {(index + 1).toString().padStart(2, "0")}
              </span>

              <p>{limitation}</p>

              <ArrowUpRight size={16} />

            </div>

          ))}

        </div>

      </section>


      {/* FOOTER */}

      <footer className="reports-footer">

        <div>

          <span className="reports-footer-mark">M.</span>

          <div>
            <strong>ModelAudit</strong>
            <p>Model supply-chain inspection framework</p>
          </div>

        </div>


        <span>
          END OF ASSESSMENT RECORD · VERSION {metadata.report_version || "1.1"}
        </span>

      </footer>

    </main>
  );
}