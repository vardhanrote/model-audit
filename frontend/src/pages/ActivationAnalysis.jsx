import { useEffect, useState } from "react";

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
import { getFinalAssessment } from "../services/api";


const layerCount = auditData.model.layers;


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


function getChangedLayerIndex(item) {
  if (typeof item === "number") {
    return item;
  }

  if (typeof item === "string") {
    const match = item.match(/\d+/);
    return match ? Number(match[0]) : null;
  }

  if (item && typeof item === "object") {
    const value =
      item.layer_index ??
      item.layer ??
      item.layer_id ??
      item.index;

    if (typeof value === "number") {
      return value;
    }

    if (typeof value === "string") {
      const match = value.match(/\d+/);
      return match ? Number(match[0]) : null;
    }
  }

  return null;
}


function ActivationLayerMap({ changedLayers }) {
  const layers = Array.from({ length: layerCount }, (_, index) => index);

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
        {layers.map((layer) => {
          const hasDrift = changedLayers.includes(layer);

          return (
            <div
              className={`activation-layer-node ${
                hasDrift ? "activation-layer-drift" : ""
              }`}
              key={layer}
              title={`Layer ${layer}: ${
                hasDrift
                  ? "activation change reported"
                  : "no observed activation drift"
              }`}
            >
              <span className="activation-node-number">
                {String(layer).padStart(2, "0")}
              </span>

              <span className="activation-node-indicator" />
            </div>
          );
        })}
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
          {changedLayers.length === 0
            ? `All ${layerCount} transformer layers aligned in this comparison`
            : `${changedLayers.length} layers with reported activation changes`}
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


function AgreementVisual({ agreement }) {
  return (
    <div className="agreement-visual">
      <div className="agreement-ring">
        <div className="agreement-ring-inner">
          <span className="agreement-value">
            {Number(agreement).toFixed(1)}%
          </span>
          <span className="agreement-label">AGREEMENT</span>
        </div>
      </div>

      <div className="agreement-description">
        <CheckCircle2 size={20} />

        <div>
          <strong>Top-1 prediction agreement</strong>
          <p>
            The evaluated base and candidate outputs selected the same
            top-ranked token across the recorded activation comparisons.
          </p>
        </div>
      </div>
    </div>
  );
}


function DivergenceVisual({ meanKL }) {
  const divergence = Number(meanKL);
  const normalizedWidth = Math.min(
    Math.max(divergence * 100, 0),
    100
  );

  return (
    <div className="divergence-visual">
      <div className="divergence-header">
        <div>
          <span className="activation-eyebrow">MEAN KL DIVERGENCE</span>
          <div className="divergence-value">
            {divergence.toFixed(4)}
          </div>
        </div>

        <span className="divergence-status">
          <CheckCircle2 size={14} />
          {divergence === 0
            ? "No observed divergence"
            : "Divergence measured"}
        </span>
      </div>

      <div className="divergence-scale">
        <div className="divergence-scale-track">
          <div
            className="divergence-scale-marker"
            style={{
              left: `${normalizedWidth}%`,
            }}
          />
        </div>

        <div className="divergence-scale-labels">
          <span>0.00</span>
          <span>Increasing divergence</span>
        </div>
      </div>

      <p>
        {divergence === 0
          ? "Mean KL divergence was zero in the evaluated comparison, indicating matching recorded output distributions for this experiment."
          : "A non-zero mean KL divergence was measured. Further investigation is needed to understand the extent and significance of the observed distribution differences."}
      </p>
    </div>
  );
}


function mapReportToActivation(report) {
  const activation =
    report?.primary_candidate_evidence?.activation ?? {};

  const summary = activation.summary ?? {};

  const rawChangedLayers =
    activation.layers_with_activation_changes ?? [];

  const changedLayers = [
    ...new Set(
      rawChangedLayers
        .map(getChangedLayerIndex)
        .filter(
          (layer) =>
            Number.isInteger(layer) &&
            layer >= 0 &&
            layer < layerCount
        )
    ),
  ];

  return {
    ...auditData.activation,

    available: activation.available ?? false,

    promptsEvaluated:
      summary.prompts_analyzed ??
      auditData.activation.promptsEvaluated,

    layerStates:
      summary.layers_analyzed ??
      auditData.activation.layerStates,

    agreement:
      summary.next_token_agreement_percentage ??
      auditData.activation.agreement,

    meanKL:
      summary.mean_next_token_kl_divergence ??
      auditData.activation.meanKL,

    changedLayers,
    changedLayerCount: rawChangedLayers.length,
  };
}


export default function ActivationAnalysis() {
  const [activation, setActivation] = useState({
    ...auditData.activation,
    changedLayers: [],
    changedLayerCount: 0,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [apiError, setApiError] = useState(null);

  useEffect(() => {
    let isMounted = true;

    async function loadActivationData() {
      try {
        setIsLoading(true);
        setApiError(null);

        const report = await getFinalAssessment();

        if (isMounted) {
          setActivation(mapReportToActivation(report));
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

    loadActivationData();

    return () => {
      isMounted = false;
    };
  }, []);


  const changedLayers = activation.changedLayers ?? [];

  const agreement = Number(activation.agreement);
  const meanKL = Number(activation.meanKL);


  return (
    <main className="activation-page">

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
          Unable to retrieve the latest activation analysis.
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
          Synchronizing activation evidence...
        </div>
      )}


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
              <strong>{auditData.model.base}</strong>
            </div>

            <div>
              <span>CANDIDATE</span>
              <strong>{auditData.model.candidate}</strong>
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
          <strong>
            {activation.available
              ? "ANALYSIS COMPLETE"
              : "ANALYSIS STATUS UNKNOWN"}
          </strong>
        </div>

        <span>
          {activation.promptsEvaluated} prompts evaluated
        </span>

        <span>
          {activation.layerStates} recorded layer states
        </span>

        <span>
          {layerCount} transformer layers
        </span>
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
          value={agreement.toFixed(1)}
          suffix="%"
          description="Matching top-ranked tokens"
          icon={CheckCircle2}
        />

        <MetricCard
          label="Mean KL divergence"
          value={meanKL.toFixed(4)}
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
          description="A structural view of the transformer's 24 layers. The map reflects the layer-level activation evidence available in the consolidated report."
        />

        <div className="activation-panel">
          <div className="activation-panel-header">
            <div>
              <span className="activation-eyebrow">MODEL ARCHITECTURE</span>
              <h3>Transformer layer alignment</h3>
            </div>

            <span className="activation-panel-tag">
              <CheckCircle2 size={14} />
              {changedLayers.length === 0
                ? "ALIGNED"
                : `${changedLayers.length} CHANGED`}
            </span>
          </div>

          <ActivationLayerMap
            changedLayers={changedLayers}
          />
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

            <AgreementVisual agreement={agreement} />
          </div>

          <div className="activation-panel">
            <div className="activation-panel-header">
              <div>
                <span className="activation-eyebrow">DISTRIBUTION COMPARISON</span>
                <h3>Measured divergence</h3>
              </div>
            </div>

            <DivergenceVisual meanKL={meanKL} />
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

          <h3>
            {meanKL === 0 && changedLayers.length === 0
              ? "No activation drift observed in this evaluation."
              : "Activation differences require investigation."}
          </h3>

          <p>
            The evaluated base and candidate checkpoints showed
            {meanKL === 0 && changedLayers.length === 0
              ? " matching reported activation measurements across the recorded prompt set."
              : " measurable differences in the reported activation evidence."}
            {" "}This result is limited to the tested inputs and measurement
            methodology. It does not establish that the underlying model
            is safe, unbiased, or free from hidden behaviours.
          </p>
        </div>
      </section>


      {/* FOOTER */}

      <footer className="overview-footer">
        <span>MODELAUDIT · ACTIVATION ANALYSIS</span>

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