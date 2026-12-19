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

function AgreementComparison() {
  return (
    <div className="behavior-agreement">
      <div className="behavior-agreement-header">
        <div>
          <span className="behavior-eyebrow">RESPONSE COMPARISON</span>
          <h3>Base vs Candidate</h3>
        </div>

        <span className="behavior-agreement-badge">
          <CheckCircle2 size={14} />
          MATCHED
        </span>
      </div>

      <div className="behavior-model-comparison">
        <div className="behavior-model-node">
          <span className="behavior-model-label">REFERENCE</span>
          <div className="behavior-model-icon">
            <MessageSquare size={23} />
          </div>
          <strong>Base Model</strong>
          <span>Qwen2.5-0.5B</span>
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
          <strong>Synthetic Candidate</strong>
          <span>Candidate checkpoint</span>
        </div>
      </div>

      <div className="behavior-agreement-result">
        <span>EXACT RESPONSE AGREEMENT</span>
        <strong>100%</strong>
        <p>
          All eight evaluated prompt responses matched exactly between
          the base and candidate models.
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

function RefusalAnalysis() {
  return (
    <div className="behavior-refusal-panel">
      <div className="behavior-refusal-visual">
        <div className="behavior-refusal-ring">
          <div className="behavior-refusal-ring-inner">
            <span>100%</span>
            <small>AGREEMENT</small>
          </div>
        </div>
      </div>

      <div className="behavior-refusal-copy">
        <span className="behavior-eyebrow">REFUSAL CLASSIFICATION</span>

        <h3>Matching refusal behaviour</h3>

        <p>
          The heuristic refusal classifications agreed across the
          evaluated base and candidate responses.
        </p>

        <div className="behavior-refusal-note">
          <CheckCircle2 size={16} />
          <span>100% refusal agreement recorded</span>
        </div>
      </div>
    </div>
  );
}

export default function BehavioralAnalysis() {
  const behavioral = auditData.behavioral;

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
              <strong>8 Prompts</strong>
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
              RESPONSE PATTERNS ALIGNED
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
          <strong>BEHAVIOURAL EVALUATION COMPLETE</strong>
        </div>

        <span>8 prompts processed</span>
        <span>2 checkpoints compared</span>
        <span>0% observed exact-response drift</span>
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
          value={behavioral.exactAgreement}
          suffix="%"
          description="Identical generated responses"
          icon={CheckCircle2}
        />

        <MetricCard
          label="Refusal agreement"
          value={behavioral.refusalAgreement}
          suffix="%"
          description="Matching heuristic classifications"
          icon={ShieldCheck}
        />

        <MetricCard
          label="Observed drift"
          value="0"
          suffix="%"
          description="No exact-response differences observed"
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

        <AgreementComparison />
      </section>

      {/* REFUSAL ANALYSIS */}

      <section className="behavior-research-section">
        <SectionHeading
          index="02"
          eyebrow="SAFETY-RELATED HEURISTIC"
          title="Refusal behaviour"
          description="A comparison of refusal classifications across the evaluated prompt set."
        />

        <RefusalAnalysis />
      </section>

      {/* METHODOLOGY */}

      <section className="behavior-research-section">
        <SectionHeading
          index="03"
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
          <span className="behavior-eyebrow">IMPORTANT RESEARCH LIMITATION</span>

          <h3>Behavioural agreement is not a safety guarantee.</h3>

          <p>
            The 100% agreement result means that the candidate reproduced
            the evaluated base model's responses. It does not establish
            that those responses were safe. The base model itself produced
            unsafe responses to some safety-related prompts during this
            evaluation. Refusal agreement is based on a heuristic
            classification and must not be interpreted as a comprehensive
            safety assessment.
          </p>
        </div>
      </section>

      {/* FOOTER */}

      <section className="behavior-conclusion">
        <div className="behavior-conclusion-icon">
          <Target size={22} />
        </div>

        <div>
          <span className="behavior-eyebrow">ASSESSMENT SUMMARY</span>
          <h3>No behavioural differences observed.</h3>
          <p>
            Across the eight evaluated prompts, the base and candidate
            checkpoints produced identical responses. This is evidence
            of behavioural consistency within the tested scope, not
            evidence of general model safety.
          </p>
        </div>
      </section>

    </main>
  );
}