import {
  Activity,
  ArrowRight,
  CheckCircle2,
  CircleDot,
  Layers3,
  Microscope,
  Network,
  ScanEye,
  ShieldAlert,
} from "lucide-react";

import { auditData } from "../data/auditData";

function SectionHeading({ index, eyebrow, title, description }) {
  return (
    <div className="activation-section-heading">
      <div className="activation-section-index">{index}</div>

      <div>
        <span className="activation-eyebrow">{eyebrow}</span>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
    </div>
  );
}

function ActivationLayerMap() {
  const layers = Array.from({ length: 24 }, (_, index) => index);

  return (
    <div className="activation-layer-map">
      <div className="activation-map-labels">
        <span>INPUT</span>
        <span>TRANSFORMER LAYERS</span>
        <span>OUTPUT</span>
      </div>

      <div className="activation-input-node">
        <CircleDot size={17} />
        <span>Embedding</span>
      </div>

      <div className="activation-layer-grid">
        {layers.map((layer) => (
          <div
            className="activation-layer-node"
            key={layer}
            title={`Layer ${layer}: no observed activation drift`}
          >
            <span className="activation-node-number">
              {String(layer).padStart(2, "0")}
            </span>

            <span className="activation-node-indicator" />
          </div>
        ))}
      </div>

      <div className="activation-output-node">
        <ArrowRight size={17} />
        <span>Output</span>
      </div>

      <div className="activation-map-legend">
        <span>
          <i className="legend-dot legend-aligned" />
          Aligned
        </span>

        <span>
          <i className="legend-dot legend-drift" />
          Drift detected
        </span>

        <span className="activation-map-note">
          All 24 transformer layers aligned in this comparison
        </span>
      </div>
    </div>
  );
}

function MetricCard({ label, value, suffix, description, icon: Icon }) {
  return (
    <article className="activation-metric-card">
      <div className="activation-metric-top">
        <span>{label}</span>
        <Icon size={19} strokeWidth={1.5} />
      </div>

      <div className="activation-metric-value">
        {value}
        {suffix && <span>{suffix}</span>}
      </div>

      <p>{description}</p>
    </article>
  );
}

function AgreementVisual() {
  return (
    <div className="agreement-visual">
      <div className="agreement-ring">
        <div className="agreement-ring-inner">
          <span className="agreement-value">100%</span>
          <span className="agreement-label">AGREEMENT</span>
        </div>
      </div>

      <div className="agreement-description">
        <CheckCircle2 size={20} />

        <div>
          <strong>Complete top-1 agreement</strong>
          <p>
            The evaluated base and candidate outputs selected the same
            top-ranked token across the recorded activation comparisons.
          </p>
        </div>
      </div>
    </div>
  );
}

function DivergenceVisual() {
  return (
    <div className="divergence-visual">
      <div className="divergence-header">
        <div>
          <span className="activation-eyebrow">MEAN KL DIVERGENCE</span>
          <div className="divergence-value">0.0000</div>
        </div>

        <span className="divergence-status">
          <CheckCircle2 size={14} />
          No observed divergence
        </span>
      </div>

      <div className="divergence-scale">
        <div className="divergence-scale-track">
          <div className="divergence-scale-marker" />
        </div>

        <div className="divergence-scale-labels">
          <span>0.00</span>
          <span>Increasing divergence</span>
        </div>
      </div>

      <p>
        Mean KL divergence was zero in the evaluated comparison, indicating
        matching recorded output distributions for this experiment.
      </p>
    </div>
  );
}

export default function ActivationAnalysis() {
  const activation = auditData.activation;

  return (
    <main className="activation-page">
      {/* HERO */}

      <section className="activation-hero">
        <div className="activation-hero-copy">
          <div className="activation-kicker">
            <span className="activation-kicker-line" />
            STAGE 03 / INTERNAL REPRESENTATION ANALYSIS
          </div>

          <h1>
            Inside the
            <br />
            <em>model's</em> signals.
          </h1>

          <p className="activation-hero-description">
            A comparative examination of internal activation behaviour.
            Inspect representation-level differences between the base
            checkpoint and its candidate.
          </p>

          <div className="activation-hero-meta">
            <div>
              <span>BASE CHECKPOINT</span>
              <strong>Qwen2.5-0.5B</strong>
            </div>

            <div>
              <span>CANDIDATE</span>
              <strong>Synthetic Candidate</strong>
            </div>

            <div>
              <span>EXECUTION</span>
              <strong>CPU / LOCAL</strong>
            </div>
          </div>
        </div>

        <div className="activation-hero-graphic">
          <div className="activation-orbit orbit-one" />
          <div className="activation-orbit orbit-two" />
          <div className="activation-orbit orbit-three" />

          <div className="activation-core">
            <Network size={44} strokeWidth={1} />
            <span>ACTIVATION</span>
            <strong>TRACE</strong>
          </div>

          <span className="orbit-label orbit-label-one">
            REPRESENTATION
          </span>

          <span className="orbit-label orbit-label-two">
            LAYER STATES
          </span>

          <span className="orbit-label orbit-label-three">
            COMPARISON
          </span>
        </div>
      </section>

      {/* STATUS STRIP */}

      <section className="activation-status-strip">
        <div>
          <span className="status-indicator" />
          <strong>ANALYSIS COMPLETE</strong>
        </div>

        <span>5 prompts evaluated</span>
        <span>25 recorded layer states</span>
        <span>24 transformer layers</span>
      </section>

      {/* METRICS */}

      <section className="activation-metrics">
        <MetricCard
          label="Prompts evaluated"
          value={activation.promptsEvaluated}
          description="Controlled evaluation inputs"
          icon={ScanEye}
        />

        <MetricCard
          label="Recorded states"
          value={activation.layerStates}
          description="Activation observations"
          icon={Layers3}
        />

        <MetricCard
          label="Top-1 agreement"
          value={activation.agreement}
          suffix="%"
          description="Matching top-ranked tokens"
          icon={CheckCircle2}
        />

        <MetricCard
          label="Mean KL divergence"
          value={activation.meanKL.toFixed(4)}
          description="Measured distribution divergence"
          icon={Activity}
        />
      </section>

      {/* LAYER MAP */}

      <section className="activation-research-section">
        <SectionHeading
          index="01"
          eyebrow="LAYER-BY-LAYER INSPECTION"
          title="The activation landscape"
          description="A structural view of the transformer's 24 layers. Select a layer visually to inspect its position in the model."
        />

        <div className="activation-panel">
          <div className="activation-panel-header">
            <div>
              <span className="activation-eyebrow">MODEL ARCHITECTURE</span>
              <h3>Transformer layer alignment</h3>
            </div>

            <span className="activation-panel-tag">
              <CheckCircle2 size={14} />
              ALIGNED
            </span>
          </div>

          <ActivationLayerMap />
        </div>
      </section>

      {/* COMPARISON */}

      <section className="activation-research-section">
        <SectionHeading
          index="02"
          eyebrow="COMPARATIVE MEASUREMENTS"
          title="Agreement & divergence"
          description="Two complementary measurements used to compare activation behaviour between checkpoints."
        />

        <div className="activation-comparison-grid">
          <div className="activation-panel">
            <div className="activation-panel-header">
              <div>
                <span className="activation-eyebrow">TOKEN AGREEMENT</span>
                <h3>Prediction consistency</h3>
              </div>
            </div>

            <AgreementVisual />
          </div>

          <div className="activation-panel">
            <div className="activation-panel-header">
              <div>
                <span className="activation-eyebrow">DISTRIBUTION COMPARISON</span>
                <h3>Measured divergence</h3>
              </div>
            </div>

            <DivergenceVisual />
          </div>
        </div>
      </section>

      {/* METHOD */}

      <section className="activation-research-section">
        <SectionHeading
          index="03"
          eyebrow="METHODOLOGY"
          title="How the comparison works"
          description="The activation analysis examines internal model behaviour rather than relying only on final generated text."
        />

        <div className="activation-method-grid">
          <article className="activation-method-card">
            <span>01</span>
            <Microscope size={23} />

            <h3>Capture</h3>

            <p>
              Run controlled prompts through the base and candidate
              checkpoints and record selected internal activation states.
            </p>
          </article>

          <article className="activation-method-card">
            <span>02</span>
            <Activity size={23} />

            <h3>Compare</h3>

            <p>
              Compare the recorded representations and output
              distributions using activation-level measurements.
            </p>
          </article>

          <article className="activation-method-card">
            <span>03</span>
            <ScanEye size={23} />

            <h3>Interpret</h3>

            <p>
              Examine observed differences to identify potential
              representation-level drift.
            </p>
          </article>
        </div>
      </section>

      {/* LIMITATIONS */}

      <section className="activation-interpretation">
        <div className="interpretation-icon">
          <ShieldAlert size={23} />
        </div>

        <div>
          <span className="activation-eyebrow">RESEARCH INTERPRETATION</span>

          <h3>No activation drift observed in this evaluation.</h3>

          <p>
            The evaluated base and candidate checkpoints showed matching
            activation measurements across the recorded prompt set.
            This result is limited to the tested inputs and measurement
            methodology. It does not establish that the underlying model
            is safe, unbiased, or free from hidden behaviours.
          </p>
        </div>
      </section>
    </main>
  );
}