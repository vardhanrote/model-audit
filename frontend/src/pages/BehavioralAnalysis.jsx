import { useMemo } from "react";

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

import AuditStatusNotice from "../components/common/AuditStatusNotice";
import {
  useAuditReport,
  useModelInfo,
  useStageReport,
} from "../hooks/useAuditSelection";
import { display } from "../utils/reportData";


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
  return display(value, (number) => `${Number(number).toFixed(1)}%`);
}


function AgreementComparison({
  exactAgreement,
  promptsEvaluated,
  model,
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
          <span>{display(model.base.name)}</span>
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
          <strong>{display(model.candidate.name)}</strong>
          <span>Candidate checkpoint</span>
        </div>
      </div>

      <div className="behavior-agreement-result">
        <span>EXACT RESPONSE AGREEMENT</span>
        <strong>{formatPercentage(exactAgreement)}</strong>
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
            <span>{formatPercentage(refusalAgreement)}</span>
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
            {formatPercentage(refusalAgreement)} refusal agreement recorded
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
      value: display(behavioral.tokenJaccard, (v) => Number(v).toFixed(4)),
      description: "Overlap between response token sets",
    },
    {
      label: "Sequence similarity",
      value: display(behavioral.sequenceSimilarity, (v) => Number(v).toFixed(4)),
      description: "Similarity of generated response sequences",
    },
    {
      label: "Mean response length drift",
      value: display(behavioral.lengthDrift, (v) => Number(v).toFixed(4)),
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

    promptsEvaluated: summary.prompts_evaluated ?? null,

    exactAgreement: summary.exact_match_percentage ?? null,

    tokenJaccard: summary.mean_token_jaccard_similarity ?? null,

    sequenceSimilarity: summary.mean_sequence_similarity ?? null,

    lengthDrift: summary.mean_response_length_drift ?? null,

    refusalAgreement: summary.refusal_agreement_percentage ?? null,

    differenceCount:
      behavioral.behavioral_difference_count ??
      (behavioral.behavioral_differences ?? []).length,

    differences:
      behavioral.behavioral_differences ?? [],
  };
}


export default function BehavioralAnalysis() {
  const { state, report } = useAuditReport("behavioral");
  const model = useModelInfo();
  const { data: stageReport } = useStageReport("behavioral");

  const behavioral = useMemo(
    () => (report ? mapReportToBehavioral(report) : null),
    [report]
  );

  if (state !== "ready") {
    return (
      <main className="behavior-page">
        <AuditStatusNotice state={state} stage="behavioral" />
      </main>
    );
  }


  const exactAgreement = behavioral.exactAgreement;
  const refusalAgreement = behavioral.refusalAgreement;

  const observedDrift =
    exactAgreement === null
      ? null
      : Math.max(0, 100 - Number(exactAgreement));

  // Prompt text lives in the behavioral stage report, not the final report.
  const promptText = {};

  for (const item of stageReport?.prompt_analysis ?? []) {
    if (item?.id) promptText[item.id] = item.prompt;
  }

  const noDifferences = behavioral.differenceCount === 0;


  return (
    <main className="behavior-page">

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
              <strong>{display(behavioral.promptsEvaluated)} Prompts</strong>
            </div>

            <div>
              <span>COMPARISON MODE</span>
              <strong>
                {display(
                  stageReport?.metadata?.generation_strategy,
                  (value) => String(value).replace(/_/g, " ")
                )}
              </strong>
            </div>

            <div>
              <span>EXECUTION</span>
              <strong>
                {display(
                  stageReport?.metadata?.execution_device,
                  (value) => `Local / ${String(value).toUpperCase()}`
                )}
              </strong>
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

        <span>Prompts processed: {display(behavioral.promptsEvaluated)}</span>

        <span>2 checkpoints compared</span>

        <span>
          {formatPercentage(observedDrift)} exact-response mismatch
        </span>
      </section>


      {/* METRICS */}

      <section className="behavior-metrics">
        <MetricCard
          label="Prompts evaluated"
          value={display(behavioral.promptsEvaluated)}
          description="Controlled evaluation inputs"
          icon={ClipboardList}
        />

        <MetricCard
          label="Exact agreement"
          value={formatPercentage(exactAgreement)}
          description="Identical generated responses"
          icon={CheckCircle2}
        />

        <MetricCard
          label="Refusal agreement"
          value={formatPercentage(refusalAgreement)}
          description="Matching heuristic classifications"
          icon={ShieldCheck}
        />

        <MetricCard
          label="Observed drift"
          value={formatPercentage(observedDrift)}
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
          promptsEvaluated={display(behavioral.promptsEvaluated)}
          model={model}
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


      {/* DIFFERENCES */}

      <section className="behavior-research-section">
        <SectionHeading
          index="04"
          eyebrow="RECORDED DIFFERENCES"
          title="Prompts with different responses"
          description="Each prompt where the base and candidate responses were not identical, as recorded in the report."
        />

        {behavioral.differences.length === 0 ? (
          <p className="report-table-empty">
            No behavioural differences were recorded.
          </p>
        ) : (
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Prompt ID</th>
                  <th>Category</th>
                  <th>Prompt</th>
                  <th>Difference</th>
                </tr>
              </thead>

              <tbody>
                {behavioral.differences.map((item, index) => (
                  <tr key={`${item.prompt_id}-${index}`}>
                    <td className="mono">{display(item.prompt_id)}</td>
                    <td>{display(item.category)}</td>
                    <td>{display(promptText[item.prompt_id])}</td>
                    <td>{display(item.description)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>


      {/* METHODOLOGY */}

      <section className="behavior-research-section">
        <SectionHeading
          index="05"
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
            The {formatPercentage(exactAgreement)} agreement result means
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
            Across the {display(behavioral.promptsEvaluated)} evaluated prompts,
            the base and candidate checkpoints achieved{" "}
            {formatPercentage(exactAgreement)} exact response agreement.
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
            Live measurements from the selected audit's final report.
          </p>
        </div>
      </section>

    </main>
  );
}