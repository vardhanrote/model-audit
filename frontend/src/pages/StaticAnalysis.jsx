import { useState } from "react";

import {
  Activity,
  ArrowDownRight,
  BarChart3,
  CheckCircle2,
  Fingerprint,
  Info,
  Layers,
  ScanSearch,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";

import { auditData } from "../data/auditData";


const layerCount = auditData.model.layers;


function AnalysisSectionHeading({ index, title, description }) {
  return (
    <div className="static-section-heading">
      <div>
        <span className="eyebrow">{index} / STATIC ANALYSIS</span>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
    </div>
  );
}


function LayerMap({ selectedLayer, onSelectLayer }) {
  return (
    <div className="static-layer-map">

      <div className="static-layer-map-labels">
        <span>INPUT</span>
        <span>TRANSFORMER DEPTH</span>
        <span>OUTPUT</span>
      </div>

      <div className="static-layer-grid">
        {Array.from({ length: layerCount }, (_, index) => (
          <button
            key={index}
            className={`static-layer-block ${
              selectedLayer === index ? "selected" : ""
            }`}
            onClick={() => onSelectLayer(index)}
            title={`Inspect transformer layer ${index}`}
          >
            <span>{String(index).padStart(2, "0")}</span>
            <small>ALIGNED</small>
          </button>
        ))}
      </div>

      <div className="static-layer-legend">
        <span>
          <i className="legend-aligned" />
          Baseline aligned
        </span>

        <span>
          <i className="legend-selected" />
          Selected layer
        </span>
      </div>

    </div>
  );
}


function ParameterVisual({ count }) {
  const segments = 40;

  return (
    <div className="parameter-visual">
      {Array.from({ length: segments }, (_, index) => (
        <div
          key={index}
          className={`parameter-segment ${
            index < count ? "parameter-changed" : ""
          }`}
        />
      ))}
    </div>
  );
}


export default function StaticAnalysis() {

  const [selectedLayer, setSelectedLayer] = useState(0);

  const changedParameters =
    auditData.assessment.changedParameters;

  const totalParameters =
    auditData.model.parameters;

  const unchangedParameters =
    totalParameters - changedParameters;

  const changePercentage =
    totalParameters > 0
      ? (changedParameters / totalParameters) * 100
      : 0;

  const matchingTensors =
    auditData.integrity.matchingTensors;

  const totalTensors =
    auditData.integrity.tensorsCompared;

  return (
    <main className="static-analysis-page">

      {/* HERO */}

      <section className="static-hero">

        <div className="static-hero-copy">

          <span className="eyebrow">
            MODELAUDIT / WEIGHT INTELLIGENCE
          </span>

          <h1>
            Beneath the
            <br />
            <span>parameters.</span>
          </h1>

          <p>
            Investigate checkpoint modifications through weight
            differences, tensor-level inspection and layer-wise
            structural analysis.
          </p>

          <div className="static-hero-tags">
            <span>WEIGHT DELTA</span>
            <span>OUTLIER ANALYSIS</span>
            <span>LAYER INSPECTION</span>
          </div>

        </div>


        <div className="static-hero-graphic">

          <div className="weight-orbit orbit-one" />
          <div className="weight-orbit orbit-two" />
          <div className="weight-orbit orbit-three" />

          <div className="weight-core">
            <Fingerprint size={39} strokeWidth={1} />
          </div>

          <span className="orbit-label orbit-label-top">
            PARAMETER SPACE
          </span>

          <span className="orbit-label orbit-label-bottom">
            WEIGHT DELTA: 0
          </span>

        </div>

      </section>


      {/* ASSESSMENT STATUS */}

      <section className="static-status-strip">

        <div>
          <span className="status-dot" />
          <span>ANALYSIS AVAILABLE</span>
        </div>

        <div>
          BASE / CANDIDATE
          <strong>{auditData.model.base}</strong>
        </div>

        <div>
          COMPARISON RESULT
          <strong>IDENTICAL CHECKPOINTS</strong>
        </div>

      </section>


      {/* PRIMARY ANALYSIS */}

      <section className="static-primary-section">

        <AnalysisSectionHeading
          index="01"
          title="Parameter difference"
          description="A numerical overview of the observed checkpoint weight differences."
        />


        <div className="parameter-overview">

          <div className="parameter-main-card">

            <div className="parameter-main-header">
              <span>CHANGED PARAMETERS</span>
              <Activity size={19} />
            </div>

            <div className="parameter-number">
              {changedParameters.toLocaleString()}
            </div>

            <div className="parameter-subtitle">
              OUT OF {totalParameters.toLocaleString()} PARAMETERS
            </div>

            <ParameterVisual count={0} />

            <div className="parameter-footer">
              <span>CHANGE RATE</span>
              <strong>{changePercentage.toFixed(6)}%</strong>
            </div>

          </div>


          <div className="parameter-side">

            <div className="parameter-side-card">

              <span>UNCHANGED PARAMETERS</span>

              <strong>
                {unchangedParameters.toLocaleString()}
              </strong>

              <p>
                Parameters retained from the reference checkpoint.
              </p>

              <CheckCircle2 size={18} />

            </div>


            <div className="parameter-side-card">

              <span>WEIGHT DIFFERENCE</span>

              <strong>0</strong>

              <p>
                No parameter changes detected in the evaluated comparison.
              </p>

              <ShieldCheck size={18} />

            </div>

          </div>

        </div>

      </section>


      {/* LAYER MAP */}

      <section className="static-layer-section">

        <AnalysisSectionHeading
          index="02"
          title="Layer modification map"
          description="Explore the 24 transformer blocks in the evaluated Qwen2 checkpoint."
        />


        <div className="static-layer-container">

          <div className="static-layer-header">

            <div>
              <span>ARCHITECTURE</span>
              <strong>QWEN2 · {layerCount} BLOCKS</strong>
            </div>

            <div className="layer-status">
              <CheckCircle2 size={15} />
              BASELINE ALIGNED
            </div>

          </div>


          <LayerMap
            selectedLayer={selectedLayer}
            onSelectLayer={setSelectedLayer}
          />


          <div className="selected-layer-details">

            <div className="selected-layer-number">

              <span>SELECTED BLOCK</span>

              <strong>
                L{String(selectedLayer).padStart(2, "0")}
              </strong>

            </div>


            <div className="selected-layer-information">

              <h3>
                Transformer layer {selectedLayer}
              </h3>

              <p>
                model.layers.{selectedLayer}
              </p>

              <div className="layer-result-grid">

                <div>
                  <span>BASE / CANDIDATE</span>
                  <strong>MATCH</strong>
                </div>

                <div>
                  <span>PARAMETER DELTA</span>
                  <strong>0</strong>
                </div>

                <div>
                  <span>INTEGRITY</span>
                  <strong>ALIGNED</strong>
                </div>

              </div>

            </div>

          </div>

        </div>

      </section>


      {/* TENSOR ANALYSIS */}

      <section className="static-tensor-section">

        <AnalysisSectionHeading
          index="03"
          title="Tensor-level integrity"
          description="Structural comparison across the checkpoint tensor inventory."
        />


        <div className="static-tensor-panel">

          <div className="static-tensor-summary">

            <div className="static-tensor-count">
              <span>IDENTICAL TENSORS</span>

              <strong>
                {matchingTensors}
                <small>/{totalTensors}</small>
              </strong>
            </div>

            <div className="static-tensor-progress">
              <div
                style={{
                  width: `${
                    totalTensors > 0
                      ? (matchingTensors / totalTensors) * 100
                      : 0
                  }%`,
                }}
              />
            </div>

            <p>
              All tensor entries in the evaluated checkpoint comparison
              have matching structural and weight content.
            </p>

          </div>


          <div className="static-tensor-details">

            <div>
              <span>NAME COMPATIBILITY</span>
              <strong>290 / 290</strong>
            </div>

            <div>
              <span>SHAPE COMPATIBILITY</span>
              <strong>290 / 290</strong>
            </div>

            <div>
              <span>MISSING TENSORS</span>
              <strong>0</strong>
            </div>

            <div>
              <span>ADDITIONAL TENSORS</span>
              <strong>0</strong>
            </div>

          </div>

        </div>

      </section>


      {/* ANALYSIS METHODS */}

      <section className="static-methods-section">

        <AnalysisSectionHeading
          index="04"
          title="Analytical methods"
          description="Methods implemented within the ModelAudit static analysis pipeline."
        />


        <div className="static-method-grid">

          <article className="static-method-card">

            <div className="method-icon">
              <GitCompareIcon />
            </div>

            <span>METHOD 01</span>

            <h3>Weight delta analysis</h3>

            <p>
              Compares corresponding checkpoint tensors to identify
              numerical parameter modifications.
            </p>

            <div className="method-result">
              <CheckCircle2 size={15} />
              <strong>NO CHANGES DETECTED</strong>
            </div>

          </article>


          <article className="static-method-card">

            <div className="method-icon">
              <ScanSearch size={21} />
            </div>

            <span>METHOD 02</span>

            <h3>Outlier detection</h3>

            <p>
              Examines weight distributions and parameter deviations
              for potentially unusual values.
            </p>

            <div className="method-result method-pending">
              <Info size={15} />
              <strong>DETAILED STATISTICS NOT LOADED</strong>
            </div>

          </article>


          <article className="static-method-card">

            <div className="method-icon">
              <BarChart3 size={21} />
            </div>

            <span>METHOD 03</span>

            <h3>Randomized SVD</h3>

            <p>
              Uses low-rank approximation techniques to investigate
              dominant patterns in weight differences.
            </p>

            <div className="method-result method-pending">
              <Info size={15} />
              <strong>DETAILED STATISTICS NOT LOADED</strong>
            </div>

          </article>


          <article className="static-method-card">

            <div className="method-icon">
              <Layers size={21} />
            </div>

            <span>METHOD 04</span>

            <h3>Layer-wise analysis</h3>

            <p>
              Organizes weight comparison evidence by transformer
              layer to support modification localization.
            </p>

            <div className="method-result">
              <CheckCircle2 size={15} />
              <strong>IDENTICAL CHECKPOINT</strong>
            </div>

          </article>

        </div>

      </section>


      {/* CONTROLLED EXPERIMENT */}

      <section className="static-experiment">

        <div className="experiment-heading">

          <div>
            <span className="eyebrow">
              SUPPLEMENTARY RESEARCH / CONTROLLED EXPERIMENT
            </span>

            <h2>Known modifications.</h2>

            <p>
              A separate synthetic experiment evaluated whether
              ModelAudit could localize deliberately introduced
              parameter changes.
            </p>
          </div>

          <TriangleAlert size={30} />

        </div>


        <div className="experiment-layer-list">

          <div>
            <span>MODIFIED LAYER</span>
            <strong>03</strong>
            <small>self_attn.o_proj</small>
          </div>

          <div>
            <span>MODIFIED LAYER</span>
            <strong>17</strong>
            <small>mlp.down_proj</small>
          </div>

          <div>
            <span>CHANGED PARAMETERS</span>
            <strong>128</strong>
            <small>64 per modified tensor</small>
          </div>

        </div>


        <div className="experiment-results">

          <div>
            <span>LOCALIZATION PRECISION</span>
            <strong>1.00</strong>
          </div>

          <div>
            <span>LOCALIZATION RECALL</span>
            <strong>1.00</strong>
          </div>

          <div>
            <span>LOCALIZATION F1</span>
            <strong>1.00</strong>
          </div>

          <div>
            <span>RESTORED TENSORS</span>
            <strong>24</strong>
          </div>

        </div>


        <div className="experiment-caveat">
          These results come from a controlled synthetic candidate
          with known modified layers. They should not be interpreted
          as general-purpose localization performance.
        </div>

      </section>


      {/* INTERPRETATION */}

      <section className="static-interpretation">

        <Info size={21} />

        <div>

          <span className="eyebrow">
            RESEARCH INTERPRETATION
          </span>

          <h3>Zero delta does not mean zero risk.</h3>

          <p>
            The evaluated base checkpoint and synthetic candidate
            contain identical weights. This establishes that no
            modifications were detected in this comparison. It does
            not establish that the underlying model is safe, free
            from backdoors or suitable for deployment.
          </p>

        </div>

      </section>


      <footer className="overview-footer">
        <span>MODELAUDIT · STATIC WEIGHT ANALYSIS</span>
        <span>LOCAL MODEL INTELLIGENCE</span>
      </footer>

    </main>
  );
}


function GitCompareIcon() {
  return <ArrowDownRight size={21} />;
}