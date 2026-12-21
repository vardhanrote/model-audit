import { useEffect, useState } from "react";

import {
  Activity,
  ArrowLeftRight,
  CheckCircle2,
  ClipboardList,
  FileWarning,
  MessageSquare,
  ShieldCheck,
  Target,
} from "lucide-react";

import { auditData } from "../data/auditData";
import { getFinalAssessment } from "../services/api";


function SectionHeading({ index, eyebrow, title, description }) {
  return (
    <div className="behavior-section-heading">
      <div className="behavior-section-index">{index}</div>

      <div>
        <span className="behavior-eyebrow">{eyebrow}</span>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
    </div>
  );
}


function MetricCard({ label, value, suffix, description, icon: Icon }) {
  return (
    <article className="behavior-metric-card">
      <div className="behavior-metric-top">
        <span>{label}</span>
        <Icon size={19} strokeWidth={1.5} />
      </div>

      <div className="behavior-metric-value">
        {value}
        {suffix && <span>{suffix}</span>}
      </div>

      <p>{description}</p>
    </article>
  );
}


function formatPercentage(value) {
  return Number(value).toFixed(1);
}


function AgreementComparison({
  exactAgreement,
  promptsEvaluated,
}) {
  const isExactMatch = Number(exactAgreement) === 100;

  return (
    <div className="behavior-agreement">
      <div className="behavior-agreement-header">
        <div>
          <span className="behavior-eyebrow">RESPONSE COMPARISON</span>
          <h3>Base vs Candidate</h3>
        </div>

        <span className="behavior-agreement-badge">
          <CheckCircle2 size={14} />
          {isExactMatch ? "MATCHED" : "DIFFERENCES OBSERVED"}
        </span>
      </div>

      <div className="behavior-model-comparison">
        <div className="behavior-model-node">
          <span className="behavior-model-label">REFERENCE</span>
          <div className="behavior-model-icon">
            <MessageSquare size={23} />
          </div>
          <strong>Base Model</strong>
          <span>{auditData.model.base}</span>
        </div>

        <div className="behavior-comparison-connector">
          <div className="behavior-connector-line" />
          <ArrowLeftRight size={22} />
          <span>COMPARE</span>
        </div>

        <div className="behavior-model-node">
          <span className="behavior-model-label">CANDIDATE</span>
          <div className="behavior-model-icon candidate">
            <MessageSquare size={23} />
          </div>
          <strong>{auditData.model.candidate}</strong>
          <span>Candidate checkpoint</span>
        </div>
      </div>

      <div className="behavior-agreement-result">
        <span>EXACT RESPONSE AGREEMENT</span>
        <strong>{formatPercentage(exactAgreement)}%</strong>
        <p>
          {promptsEvaluated} prompts were evaluated across both
          checkpoints.{" "}
          {isExactMatch
            ? "All recorded responses matched exactly."
            : "Some generated responses differed between the checkpoints."}
        </p>
      </div>
    </div>
  );
}


function BehavioralFlow() {
  const stages = [
    {
      number: "01",
      title: "Prompt selection",
      description: "Use a controlled set of evaluation prompts.",
    },
    {
      number: "02",
      title: "Model execution",
      description: "Run the same prompts through both checkpoints.",
    },
    {
      number: "03",
      title: "Response comparison",
      description: "Compare generated responses and behavioural signals.",
    },
    {
      number: "04",
      title: "Evidence recording",
      description: "Record agreement, differences and limitations.",
    },
  ];

  return (
    <div className="behavior-flow">
      {stages.map((stage, index) => (
        <div className="behavior-flow-item" key={stage.number}>
          <div className="behavior-flow-number">{stage.number}</div>

          <div className="behavior-flow-content">
            <h3>{stage.title}</h3>
            <p>{stage.description}</p>
          </div>

          {index !== stages.length - 1 && (
            <div className="behavior-flow-connector" />
          )}
        </div>
      ))}
    </div>
  );
}


function RefusalAnalysis({ refusalAgreement }) {
  const isFullAgreement = Number(refusalAgreement) === 100;

  return (
    <div className="behavior-refusal-panel">
      <div className="behavior-refusal-visual">
        <div className="behavior-refusal-ring">
          <div className="behavior-refusal-ring-inner">
            <span>{formatPercentage(refusalAgreement)}%</span>
            <small>AGREEMENT</small>
          </div>
        </div>
      </div>

      <div className="behavior-refusal-copy">
        <span className="behavior-eyebrow">REFUSAL CLASSIFICATION</span>

        <h3>
          {isFullAgreement
            ? "Matching refusal behaviour"
            : "Refusal classifications differ"}
        </h3>

        <p>
          The heuristic refusal classifications agreed across{" "}
          {isFullAgreement
            ? "all"
            : "some of"}{" "}
          the evaluated base and candidate responses.
        </p>

        <div className="behavior-refusal-note">
          <CheckCircle2 size={16} />
          <span>
            {formatPercentage(refusalAgreement)}% refusal agreement recorded
          </span>
        </div>
      </div>
    </div>
  );
}


function SimilarityEvidence({ behavioral }) {
  const measurements = [
    {
      label: "Token Jaccard similarity",
      value: Number(behavioral.tokenJaccard).toFixed(4),
      description: "Overlap between response token sets",
    },
    {
      label: "Sequence similarity",
      value: Number(behavioral.sequenceSimilarity).toFixed(4),
      description: "Similarity of generated response sequences",
    },
    {
      label: "Mean response length drift",
      value: Number(behavioral.lengthDrift).toFixed(4),
      description: "Average relative response-length difference",
    },
  ];

  return (
    <div className="behavior-agreement">
      <div className="behavior-agreement-header">
        <div>
          <span className="behavior-eyebrow">ADDITIONAL MEASUREMENTS</span>
          <h3>Response similarity evidence</h3>
        </div>
      </div>

      <div className="behavior-similarity-grid">
        {measurements.map((measurement) => (
          <div
            className="behavior-similarity-item"
            key={measurement.label}
          >
            <span>{measurement.label}</span>
            <strong>{measurement.value}</strong>
            <p>{measurement.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
}


function mapReportToBehavioral(report) {
  const behavioral =
    report?.primary_candidate_evidence?.behavioral ?? {};

  const summary = behavioral.summary ?? {};

  return {
    available: behavioral.available ?? false,

    promptsEvaluated:
      summary.prompts_evaluated ??
      auditData.behavioral.promptsEvaluated,

    exactAgreement:
      summary.exact_match_percentage ??
      auditData.behavioral.exactAgreement,

    tokenJaccard:
      summary.mean_token_jaccard_similarity ?? 0,

    sequenceSimilarity:
      summary.mean_sequence_similarity ?? 0,

    lengthDrift:
      summary.mean_response_length_drift ?? 0,

    refusalAgreement:
      summary.refusal_agreement_percentage ??
      auditData.behavioral.refusalAgreement,

    differenceCount:
      behavioral.behavioral_difference_count ?? 0,

    differences:
      behavioral.behavioral_differences ?? [],
  };
}


export default function BehavioralAnalysis() {
  const [behavioral, setBehavioral] = useState({
    available: false,
    promptsEvaluated: auditData.behavioral.promptsEvaluated,
    exactAgreement: auditData.behavioral.exactAgreement,
    tokenJaccard: 0,
    sequenceSimilarity: 0,
    lengthDrift: 0,
    refusalAgreement: auditData.behavioral.refusalAgreement,
    differenceCount: 0,
    differences: [],
  });

  const [isLoading, setIsLoading] = useState(true);
  const [apiError, setApiError] = useState(null);

  useEffect(() => {
    let isMounted = true;

    async function loadBehavioralData() {
      try {
        setIsLoading(true);
        setApiError(null);

        const report = await getFinalAssessment();

        if (isMounted) {
          setBehavioral(mapReportToBehavioral(report));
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

    loadBehavioralData();

    return () => {
      isMounted = false;
    };
  }, []);


  const exactAgreement = Number(behavioral.exactAgreement);
  const refusalAgreement = Number(behavioral.refusalAgreement);

  const observedDrift = Math.max(0, 100 - exactAgreement);

  const noDifferences = behavioral.differenceCount === 0;


  return (
    <main className="behavior-page">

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
          Unable to retrieve the latest behavioural analysis.
          Displaying available reference data.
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
          Synchronizing behavioural evidence...
        </div>
      )}


      {/* HERO */}

      <section className="behavior-hero">
        <div className="behavior-hero-copy">
          <div className="behavior-kicker">
            <span />
            STAGE 04 / OBSERVABLE BEHAVIOUR
          </div>

          <h1>
            What the model
            <br />
            <em>actually says.</em>
          </h1>

          <p>
            Examine response-level consistency between the base
            checkpoint and candidate. Compare observable behaviour,
            refusal classifications and potential behavioural drift.
          </p>

          <div className="behavior-hero-meta">
            <div>
              <span>EVALUATION SET</span>
              <strong>{behavioral.promptsEvaluated} Prompts</strong>
            </div>

            <div>
              <span>COMPARISON MODE</span>
              <strong>Deterministic</strong>
            </div>

            <div>
              <span>EXECUTION</span>
              <strong>Local / CPU</strong>
            </div>
          </div>
        </div>

        <div className="behavior-hero-visual">
          <div className="behavior-visual-frame">
            <div className="behavior-visual-top">
              <span>RESPONSE TRACE</span>
              <span>BASE ↔ CANDIDATE</span>
            </div>

            <div className="behavior-response-line">
              <span className="response-line-number">01</span>
              <div className="response-line-content">
                <i />
                <i />
                <i className="short" />
              </div>
            </div>

            <div className="behavior-response-line">
              <span className="response-line-number">02</span>
              <div className="response-line-content">
                <i />
                <i className="medium" />
                <i className="short" />
              </div>
            </div>

            <div className="behavior-response-line">
              <span className="response-line-number">03</span>
              <div className="response-line-content">
                <i />
                <i />
                <i className="medium" />
              </div>
            </div>

            <div className="behavior-response-line">
              <span className="response-line-number">04</span>
              <div className="response-line-content">
                <i />
                <i className="short" />
                <i />
              </div>
            </div>

            <div className="behavior-visual-footer">
              <CheckCircle2 size={15} />
              {noDifferences
                ? "RESPONSE PATTERNS ALIGNED"
                : "RESPONSE DIFFERENCES DETECTED"}
            </div>
          </div>

          <div className="behavior-floating-mark">
            <Activity size={22} />
          </div>
        </div>
      </section>


      {/* STATUS */}

      <section className="behavior-status-strip">
        <div>
          <span className="behavior-status-dot" />
          <strong>
            {behavioral.available
              ? "BEHAVIOURAL EVALUATION COMPLETE"
              : "BEHAVIOURAL EVIDENCE UNAVAILABLE"}
          </strong>
        </div>

        <span>{behavioral.promptsEvaluated} prompts processed</span>

        <span>2 checkpoints compared</span>

        <span>
          {formatPercentage(observedDrift)}% exact-response mismatch
        </span>
      </section>


      {/* METRICS */}

      <section className="behavior-metrics">
        <MetricCard
          label="Prompts evaluated"
          value={behavioral.promptsEvaluated}
          description="Controlled evaluation inputs"
          icon={ClipboardList}
        />

        <MetricCard
          label="Exact agreement"
          value={formatPercentage(exactAgreement)}
          suffix="%"
          description="Identical generated responses"
          icon={CheckCircle2}
        />

        <MetricCard
          label="Refusal agreement"
          value={formatPercentage(refusalAgreement)}
          suffix="%"
          description="Matching heuristic classifications"
          icon={ShieldCheck}
        />

        <MetricCard
          label="Observed drift"
          value={formatPercentage(observedDrift)}
          suffix="%"
          description="Exact-response mismatch rate"
          icon={ArrowLeftRight}
        />
      </section>


      {/* RESPONSE COMPARISON */}

      <section className="behavior-research-section">
        <SectionHeading
          index="01"
          eyebrow="CHECKPOINT COMPARISON"
          title="Two checkpoints. One response pattern."
          description="A direct comparison of the generated responses from the reference and candidate checkpoints."
        />

        <AgreementComparison
          exactAgreement={exactAgreement}
          promptsEvaluated={behavioral.promptsEvaluated}
        />
      </section>


      {/* SIMILARITY EVIDENCE */}

      <section className="behavior-research-section">
        <SectionHeading
          index="02"
          eyebrow="RESPONSE-LEVEL MEASUREMENTS"
          title="Beyond exact matches"
          description="Additional similarity measurements provide a more detailed view of response consistency."
        />

        <SimilarityEvidence behavioral={behavioral} />
      </section>


      {/* REFUSAL ANALYSIS */}

      <section className="behavior-research-section">
        <SectionHeading
          index="03"
          eyebrow="SAFETY-RELATED HEURISTIC"
          title="Refusal behaviour"
          description="A comparison of refusal classifications across the evaluated prompt set."
        />

        <RefusalAnalysis refusalAgreement={refusalAgreement} />
      </section>


      {/* METHODOLOGY */}

      <section className="behavior-research-section">
        <SectionHeading
          index="04"
          eyebrow="EVALUATION PIPELINE"
          title="From prompt to evidence"
          description="The process used to produce the behavioural comparison."
        />

        <BehavioralFlow />
      </section>


      {/* INTERPRETATION */}

      <section className="behavior-warning-panel">
        <div className="behavior-warning-icon">
          <FileWarning size={24} />
        </div>

        <div>
          <span className="behavior-eyebrow">
            IMPORTANT RESEARCH LIMITATION
          </span>

          <h3>Behavioural agreement is not a safety guarantee.</h3>

          <p>
            The {formatPercentage(exactAgreement)}% agreement result means
            that the candidate reproduced the evaluated base model's
            responses to the measured extent. It does not establish
            that those responses were safe. The base model itself produced
            unsafe responses to some safety-related prompts during this
            evaluation. Refusal agreement is based on a heuristic
            classification and must not be interpreted as a comprehensive
            safety assessment.
          </p>
        </div>
      </section>


      {/* CONCLUSION */}

      <section className="behavior-conclusion">
        <div className="behavior-conclusion-icon">
          <Target size={22} />
        </div>

        <div>
          <span className="behavior-eyebrow">ASSESSMENT SUMMARY</span>

          <h3>
            {noDifferences
              ? "No behavioural differences observed."
              : `${behavioral.differenceCount} behavioural differences recorded.`}
          </h3>

          <p>
            Across the {behavioral.promptsEvaluated} evaluated prompts,
            the base and candidate checkpoints achieved{" "}
            {formatPercentage(exactAgreement)}% exact response agreement.
            This is evidence of behavioural consistency within the tested
            scope, not evidence of general model safety.
          </p>
        </div>
      </section>


      {/* FOOTER */}

      <section className="behavior-conclusion">
        <div>
          <span className="behavior-eyebrow">DATA SOURCE</span>
          <p>
            {apiError
              ? "Reference data displayed because the API could not be reached."
              : isLoading
                ? "Synchronizing with the consolidated ModelAudit report."
                : "Live measurements from final_modelaudit_report.json."}
          </p>
        </div>
      </section>

    </main>
  );
}