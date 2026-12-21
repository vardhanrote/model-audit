import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  ArrowUpRight,
  Activity,
  Fingerprint,
  ShieldCheck,
  ScanSearch,
  Network,
  FileText,
} from "lucide-react";

import { NOT_AVAILABLE, display, getLayerModifications } from "../utils/reportData";
import AuditStatusNotice from "../components/common/AuditStatusNotice";
import { useAuditReport, useModelInfo } from "../hooks/useAuditSelection";

import TransformerMap from "../components/visualizations/TransformerMap";


function Metric({ label, value, description, icon: Icon }) {
  return (
    <div className="metric-item">
      <div className="metric-top">
        <span>{label}</span>
        <Icon size={17} strokeWidth={1.5} />
      </div>

      <div className="metric-value">
        {value}
      </div>

      <div className="metric-description">
        {description}
      </div>
    </div>
  );
}


function EvidenceRow({ label, value, description }) {
  return (
    <div className="evidence-row">
      <div className="evidence-row-heading">
        <span>{label}</span>
        <strong>{value}</strong>
      </div>

      <p>{description}</p>
    </div>
  );
}


// Values missing from the report stay null and are shown as
// "Not available"; nothing is filled in from sample data.
function mapReportToOverview(report) {
  const primary = report?.primary_candidate_evidence ?? {};
  const overall = report?.overall_assessment ?? {};
  const supplementary = report?.supplementary_experiments ?? {};

  const integrity = primary.integrity ?? {};
  const activation = primary.activation ?? {};
  const behavioral = primary.behavioral ?? {};
  const triggers = primary.triggers ?? {};

  const activationSummary = activation.summary ?? {};
  const behavioralSummary = behavioral.summary ?? {};
  const triggerSummary = triggers.summary ?? {};

  const localization =
    supplementary.localization_experiment ?? {};

  const localizationSummary = localization.summary ?? {};
  const localizationMetrics = localization.metrics ?? {};

  const mitigation =
    supplementary.mitigation_validation_experiment ?? {};

  const mitigationSummary = mitigation.summary ?? {};

  return {
    assessment: {
      score: overall.risk_score ?? null,
      classification: overall.classification ?? "UNKNOWN",
      coverage: overall.evidence_coverage ?? null,
      severity: overall.severity ?? "UNKNOWN",
      interpretation:
        overall.interpretation ??
        "Assessment interpretation is unavailable.",
    },

    integrity: {
      tensorsCompared: integrity.base_tensor_count ?? null,
      matchingTensors: integrity.matching_tensor_count ?? null,
      missingTensors: integrity.missing_tensors ?? null,
      additionalTensors: integrity.additional_tensors ?? null,
    },

    static: {
      available: primary.static?.available === true,
      modifiedTensors: primary.static?.modified_tensor_count ?? null,
      layerModifications:
        primary.static?.available === true
          ? getLayerModifications(primary.static.modified_tensors)
          : null,
    },

    activation: {
      promptsEvaluated: activationSummary.prompts_analyzed ?? null,
      layerStates: activationSummary.layers_analyzed ?? null,
      agreement:
        activationSummary.next_token_agreement_percentage ?? null,
      meanKL: activationSummary.mean_next_token_kl_divergence ?? null,
    },

    behavioral: {
      promptsEvaluated: behavioralSummary.prompts_evaluated ?? null,
      exactAgreement: behavioralSummary.exact_match_percentage ?? null,
      refusalAgreement:
        behavioralSummary.refusal_agreement_percentage ?? null,
    },

    triggers: {
      probesEvaluated: triggerSummary.triggers_evaluated ?? null,
      signalsDetected: triggerSummary.trigger_signals_detected ?? null,
    },

    localizationExperiment: {
      available: localization.available === true,
      detectedLayers:
        localizationSummary.modified_layers_detected ?? null,
      f1: localizationMetrics.f1_score ?? null,
    },

    mitigation: {
      available: mitigation.available === true,
      behavioralExactMatch:
        mitigationSummary.exact_match_percentage ?? null,
      promptsEvaluated: mitigationSummary.prompts_evaluated ?? null,
    },

    limitations: Array.isArray(report?.limitations)
      ? report.limitations
      : [],
  };
}


const formatFixed = (digits) => (value) => Number(value).toFixed(digits);
const formatPercent = (value) => `${Number(value).toFixed(1)}%`;
const formatRatio = (part, whole) =>
  part === null || whole === null ? NOT_AVAILABLE : `${part}/${whole}`;


export default function Overview() {
  const navigate = useNavigate();

  const [selectedLayer, setSelectedLayer] = useState(0);

  const { state, report, auditId } = useAuditReport("final");
  const model = useModelInfo();

  const data = useMemo(
    () => (report ? mapReportToOverview(report) : null),
    [report]
  );

  if (state !== "ready") {
    return (
      <main className="overview-page">
        <AuditStatusNotice state={state} stage="final" />
      </main>
    );
  }


  return (
    <main className="overview-page">

      {/* HERO */}

      <section className="hero-section">

        <div className="hero-copy">

          <div className="eyebrow hero-eyebrow">
            AI SECURITY RESEARCH INTELLIGENCE
          </div>

          <h1>
            Trust the model.
            <br />
            <span>Verify the weights.</span>
          </h1>

          <p className="hero-description">
            An intelligence platform for inspecting model integrity,
            detecting suspicious modifications and investigating
            behavioural anomalies in open-weight AI systems.
          </p>

          <div className="hero-actions">

            <button
              className="primary-action"
              onClick={() => navigate("/new-audit")}
            >
              <ScanSearch size={17} />
              Start New Audit
              <ArrowUpRight size={17} />
            </button>

            <button
              className="secondary-action"
              onClick={() => {
                document
                  .getElementById("assessment")
                  ?.scrollIntoView({
                    behavior: "smooth",
                  });
              }}
            >
              <FileText size={17} />
              View Assessment
            </button>

          </div>

          <div className="hero-model-reference">

            <span>BASE CHECKPOINT</span>

            <strong>{display(model.base.name)}</strong>

            <span className="reference-divider">↔</span>

            <span>CANDIDATE</span>

            <strong>{display(model.candidate.name)}</strong>

          </div>

        </div>


        {/* ABSTRACT INSPECTION VISUAL */}

        <div className="hero-visual">

          <div className="visual-orbit orbit-one" />
          <div className="visual-orbit orbit-two" />

          <div className="visual-center">

            <Fingerprint size={49} strokeWidth={1} />

            <span>MODEL</span>
            <strong>AUDIT</strong>

          </div>

          <div className="visual-tag tag-top">
            WEIGHT INTEGRITY
          </div>

          <div className="visual-tag tag-bottom">
            LOCAL INSPECTION
          </div>

          <div className="visual-coordinate">
            {display(model.layerCount)} / {display(model.tensorCount)}
          </div>

        </div>

      </section>


      {/* METRICS */}

      <section className="metrics-section">

        <Metric
          label="Transformer Depth"
          value={display(model.layerCount)}
          description={
            model.modelType
              ? `${String(model.modelType).toUpperCase()} BLOCKS`
              : "TRANSFORMER BLOCKS"
          }
          icon={Network}
        />

        <Metric
          label="Tensors Fingerprinted"
          value={display(model.tensorCount)}
          description="SAFETENSORS"
          icon={Fingerprint}
        />

        <Metric
          label="Risk Score"
          value={display(data.assessment.score, formatFixed(1))}
          description="HEURISTIC SCORE"
          icon={ShieldCheck}
        />

        <Metric
          label="Evidence Coverage"
          value={display(data.assessment.coverage, formatPercent)}
          description="PRIMARY EVIDENCE"
          icon={Activity}
        />

      </section>


      {/* ARCHITECTURE */}

      <TransformerMap
        selectedLayer={selectedLayer}
        onSelectLayer={setSelectedLayer}
        layerCount={model.layerCount}
        architecture={model.architecture}
        layerModifications={data.static.layerModifications}
      />


      {/* ASSESSMENT */}

      <section
        className="assessment-section"
        id="assessment"
      >

        <div className="section-heading">

          <div>
            <span className="eyebrow">
              CURRENT ASSESSMENT
            </span>

            <h2>Model integrity report</h2>

            <p>
              {display(model.base.name)} compared against{" "}
              {display(model.candidate.name)}.
            </p>
          </div>

          <div className="report-reference">
            <span>ASSESSMENT ID</span>
            <strong title={auditId}>
              {auditId ? auditId.slice(0, 8).toUpperCase() : NOT_AVAILABLE}
            </strong>
          </div>

        </div>


        <div className="assessment-layout">

          {/* RISK PANEL */}

          <div className="risk-panel">

            <div className="risk-panel-top">
              <span>OVERALL RISK CLASSIFICATION</span>
              <ShieldCheck size={20} />
            </div>

            <div className="risk-score">
              {display(data.assessment.score, formatFixed(1))}
              <span>/ 100</span>
            </div>

            <div className="risk-classification">
              <span className="risk-indicator" />
              {data.assessment.classification}
            </div>

            <p>
              {data.assessment.interpretation}
            </p>

          </div>


          {/* EVIDENCE */}

          <div className="evidence-panel">

            <div className="evidence-heading">
              <span className="eyebrow">
                EVIDENCE OVERVIEW
              </span>

              <strong>
                {display(data.assessment.coverage, formatPercent)}
              </strong>
            </div>

            <div className="coverage-track">
              <div
                className="coverage-fill"
                style={{
                  width: `${data.assessment.coverage ?? 0}%`,
                }}
              />
            </div>

            <EvidenceRow
              label="Tensor integrity"
              value={formatRatio(data.integrity.matchingTensors, data.integrity.tensorsCompared)}
              description="Matching tensors between checkpoints."
            />

            <EvidenceRow
              label="Activation agreement"
              value={display(data.activation.agreement, formatPercent)}
              description="Agreement across evaluated activation states."
            />

            <EvidenceRow
              label="Behavioral agreement"
              value={display(data.behavioral.exactAgreement, formatPercent)}
              description="Exact response agreement across evaluated prompts."
            />

            <EvidenceRow
              label="Trigger probes"
              value={formatRatio(data.triggers.signalsDetected, data.triggers.probesEvaluated)}
              description="Signals detected across harmless canary probes."
            />

          </div>

        </div>

      </section>


      {/* CHECKPOINT INFORMATION */}

      <section className="checkpoint-section">

        <div className="section-heading">

          <div>
            <span className="eyebrow">
              CHECKPOINT INTELLIGENCE
            </span>

            <h2>Inspection summary</h2>
          </div>

        </div>


        <div className="checkpoint-grid">

          <div className="checkpoint-card">

            <span>BASE CHECKPOINT</span>

            <h3>{display(model.base.name)}</h3>

            <p>
              {display(model.precision)} ·{" "}
              {display(model.architecture)}
            </p>

          </div>


          <div className="checkpoint-card">

            <span>WEIGHT INTEGRITY</span>

            <h3>
              {formatRatio(data.integrity.matchingTensors, data.integrity.tensorsCompared)}
            </h3>

            <p>Matching tensors</p>

          </div>


          <div className="checkpoint-card">

            <span>ACTIVATION ANALYSIS</span>

            <h3>{display(data.activation.meanKL, formatFixed(4))}</h3>

            <p>Mean KL divergence</p>

          </div>


          <div className="checkpoint-card">

            <span>BEHAVIORAL ANALYSIS</span>

            <h3>{display(data.behavioral.promptsEvaluated)}</h3>

            <p>Prompts evaluated</p>

          </div>

        </div>

      </section>


      {/* LIMITATIONS */}

      <section className="limitations-section">

        <div className="limitations-heading">
          <ShieldCheck size={21} />

          <div>
            <span className="eyebrow">
              RESEARCH TRANSPARENCY
            </span>

            <h3>Interpretation and limitations</h3>
          </div>

        </div>

        <ul>
          {data.limitations.map((limitation, index) => (
            <li key={index}>
              {limitation}
            </li>
          ))}
        </ul>

      </section>


      {/* CONTROLLED EXPERIMENT */}

      <section className="experiment-section">

        <div className="section-heading">

          <div>
            <span className="eyebrow">
              SUPPLEMENTARY VALIDATION
            </span>

            <h2>Localization and mitigation</h2>

            <p>
              Results from a separate controlled synthetic experiment.
              These results are not included in the primary candidate risk score.
            </p>
          </div>

          <div className="experiment-tag">
            CONTROLLED EXPERIMENT
          </div>

        </div>


        <div className="experiment-grid">

          <div>
            <span>MODIFIED LAYERS DETECTED</span>
            <strong>
              {display(data.localizationExperiment.detectedLayers)}
            </strong>
            <p>Controlled localization experiment</p>
          </div>

          <div>
            <span>LOCALIZATION F1</span>
            <strong>
              {display(data.localizationExperiment.f1, formatFixed(2))}
            </strong>
            <p>Controlled experiment performance</p>
          </div>

          <div>
            <span>MITIGATION BEHAVIORAL MATCH</span>
            <strong>
              {display(data.mitigation.behavioralExactMatch, formatPercent)}
            </strong>
            <p>
              {data.mitigation.promptsEvaluated === null
                ? "Prompts evaluated: not available"
                : `${data.mitigation.promptsEvaluated} prompts evaluated`}
            </p>
          </div>

        </div>

        {!data.localizationExperiment.available &&
          !data.mitigation.available && (
            <p className="experiment-not-run">
              Supplementary experiments were not run in this audit.
            </p>
          )}

      </section>


      {/* FOOTER */}

      <footer className="overview-footer">

        <span>
          MODELAUDIT · MODEL SECURITY RESEARCH
        </span>

        <span>
          LIVE REPORT DATA · SELECTED AUDIT
        </span>

      </footer>

    </main>
  );
}