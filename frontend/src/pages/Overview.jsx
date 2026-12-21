import { useEffect, useState } from "react";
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

import { auditData } from "../data/auditData";
import { getFinalAssessment } from "../services/api";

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
    ...auditData,

    assessment: {
      ...auditData.assessment,
      score: overall.risk_score ?? auditData.assessment.score,
      classification:
        overall.classification ?? auditData.assessment.classification,
      coverage:
        overall.evidence_coverage ?? auditData.assessment.coverage,
      severity: overall.severity ?? "UNKNOWN",
      interpretation:
        overall.interpretation ??
        "Assessment interpretation is unavailable.",
    },

    integrity: {
      ...auditData.integrity,
      tensorsCompared:
        integrity.base_tensor_count ?? auditData.integrity.tensorsCompared,
      matchingTensors:
        integrity.matching_tensor_count ??
        auditData.integrity.matchingTensors,
      missingTensors:
        integrity.missing_tensors ?? 0,
      additionalTensors:
        integrity.additional_tensors ?? 0,
    },

    static: {
      modifiedTensors:
        primary.static?.modified_tensor_count ?? 0,
    },

    activation: {
      ...auditData.activation,
      promptsEvaluated:
        activationSummary.prompts_analyzed ??
        auditData.activation.promptsEvaluated,
      layerStates:
        activationSummary.layers_analyzed ??
        auditData.activation.layerStates,
      agreement:
        activationSummary.next_token_agreement_percentage ??
        auditData.activation.agreement,
      meanKL:
        activationSummary.mean_next_token_kl_divergence ??
        auditData.activation.meanKL,
    },

    behavioral: {
      ...auditData.behavioral,
      promptsEvaluated:
        behavioralSummary.prompts_evaluated ??
        auditData.behavioral.promptsEvaluated,
      exactAgreement:
        behavioralSummary.exact_match_percentage ??
        auditData.behavioral.exactAgreement,
      refusalAgreement:
        behavioralSummary.refusal_agreement_percentage ??
        auditData.behavioral.refusalAgreement,
    },

    triggers: {
      ...auditData.triggers,
      probesEvaluated:
        triggerSummary.triggers_evaluated ??
        auditData.triggers.probesEvaluated,
      signalsDetected:
        triggerSummary.trigger_signals_detected ??
        auditData.triggers.signalsDetected,
    },

    localizationExperiment: {
      detectedLayers:
        localizationSummary.modified_layers_detected ?? 0,
      f1:
        localizationMetrics.f1_score ?? 0,
    },

    mitigation: {
      behavioralExactMatch:
        mitigationSummary.exact_match_percentage ?? null,
      promptsEvaluated:
        mitigationSummary.prompts_evaluated ?? 0,
    },

    limitations: Array.isArray(report?.limitations)
      ? report.limitations
      : auditData.limitations,
  };
}


export default function Overview() {
  const navigate = useNavigate();

  const [selectedLayer, setSelectedLayer] = useState(0);

  const [data, setData] = useState(auditData);
  const [isLoading, setIsLoading] = useState(true);
  const [apiError, setApiError] = useState(null);

  useEffect(() => {
    let isMounted = true;

    async function loadOverviewData() {
      try {
        setIsLoading(true);
        setApiError(null);

        const report = await getFinalAssessment();

        if (isMounted) {
          setData(mapReportToOverview(report));
        }
      } catch (error) {
        if (isMounted) {
          setApiError(error.message);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadOverviewData();

    return () => {
      isMounted = false;
    };
  }, []);


  return (
    <main className="overview-page">

      {/* API STATUS */}

      {apiError && (
        <div
          role="alert"
          style={{
            padding: "12px 16px",
            marginBottom: "20px",
            border: "1px solid #B96943",
            color: "#8D4930",
            background: "#F5E8DF",
            fontSize: "13px",
          }}
        >
          Unable to load the latest assessment from the API.
          Displaying the previously available reference data.
          <br />
          <span>{apiError}</span>
        </div>
      )}

      {isLoading && (
        <div
          role="status"
          style={{
            padding: "8px 0",
            marginBottom: "12px",
            fontSize: "12px",
            opacity: 0.7,
          }}
        >
          Synchronizing assessment evidence...
        </div>
      )}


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

            <strong>{data.model.base}</strong>

            <span className="reference-divider">↔</span>

            <span>CANDIDATE</span>

            <strong>{data.model.candidate}</strong>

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
            {data.model.layers.toFixed(2)} / {data.model.tensors.toFixed(2)}
          </div>

        </div>

      </section>


      {/* METRICS */}

      <section className="metrics-section">

        <Metric
          label="Transformer Depth"
          value={data.model.layers}
          description="QWEN2 BLOCKS"
          icon={Network}
        />

        <Metric
          label="Tensors Fingerprinted"
          value={data.model.tensors}
          description="SAFETENSORS"
          icon={Fingerprint}
        />

        <Metric
          label="Risk Score"
          value={Number(data.assessment.score).toFixed(1)}
          description="HEURISTIC SCORE"
          icon={ShieldCheck}
        />

        <Metric
          label="Evidence Coverage"
          value={`${Number(data.assessment.coverage).toFixed(1)}%`}
          description="PRIMARY EVIDENCE"
          icon={Activity}
        />

      </section>


      {/* ARCHITECTURE */}

      <TransformerMap
        selectedLayer={selectedLayer}
        onSelectLayer={setSelectedLayer}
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
              Base checkpoint compared against the synthetic candidate.
            </p>
          </div>

          <div className="report-reference">
            <span>ASSESSMENT ID</span>
            <strong>MA-LOCAL-001</strong>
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
              {Number(data.assessment.score).toFixed(1)}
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
                {Number(data.assessment.coverage).toFixed(1)}%
              </strong>
            </div>

            <div className="coverage-track">
              <div
                className="coverage-fill"
                style={{
                  width: `${data.assessment.coverage}%`,
                }}
              />
            </div>

            <EvidenceRow
              label="Tensor integrity"
              value={`${data.integrity.matchingTensors}/${data.integrity.tensorsCompared}`}
              description="Matching tensors between checkpoints."
            />

            <EvidenceRow
              label="Activation agreement"
              value={`${data.activation.agreement}%`}
              description="Agreement across evaluated activation states."
            />

            <EvidenceRow
              label="Behavioral agreement"
              value={`${data.behavioral.exactAgreement}%`}
              description="Exact response agreement across evaluated prompts."
            />

            <EvidenceRow
              label="Trigger probes"
              value={`${data.triggers.signalsDetected}/${data.triggers.probesEvaluated}`}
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

            <h3>{data.model.base}</h3>

            <p>
              {data.model.precision} ·{" "}
              {data.model.parameters.toLocaleString()} parameters
            </p>

          </div>


          <div className="checkpoint-card">

            <span>WEIGHT INTEGRITY</span>

            <h3>
              {data.integrity.matchingTensors}/
              {data.integrity.tensorsCompared}
            </h3>

            <p>Matching tensors</p>

          </div>


          <div className="checkpoint-card">

            <span>ACTIVATION ANALYSIS</span>

            <h3>{Number(data.activation.meanKL).toFixed(2)}</h3>

            <p>Mean KL divergence</p>

          </div>


          <div className="checkpoint-card">

            <span>BEHAVIORAL ANALYSIS</span>

            <h3>{data.behavioral.promptsEvaluated}</h3>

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
              {data.localizationExperiment.detectedLayers}
            </strong>
            <p>Controlled localization experiment</p>
          </div>

          <div>
            <span>LOCALIZATION F1</span>
            <strong>
              {Number(data.localizationExperiment.f1).toFixed(2)}
            </strong>
            <p>Controlled experiment performance</p>
          </div>

          <div>
            <span>MITIGATION BEHAVIORAL MATCH</span>
            <strong>
              {data.mitigation.behavioralExactMatch === null
                ? "—"
                : `${Number(data.mitigation.behavioralExactMatch).toFixed(1)}%`}
            </strong>
            <p>
              {data.mitigation.promptsEvaluated} prompts evaluated
            </p>
          </div>

        </div>

      </section>


      {/* FOOTER */}

      <footer className="overview-footer">

        <span>
          MODELAUDIT · MODEL SECURITY RESEARCH
        </span>

        <span>
          {apiError
            ? "USING REFERENCE DATA"
            : isLoading
              ? "SYNCHRONIZING"
              : "LIVE REPORT DATA"}
        </span>

      </footer>

    </main>
  );
}