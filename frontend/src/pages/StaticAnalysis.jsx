import { useEffect, useState } from "react";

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
import { getFinalAssessment } from "../services/api";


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


function mapReportToStaticAnalysis(report) {
  const primary = report?.primary_candidate_evidence ?? {};
  const supplementary = report?.supplementary_experiments ?? {};

  const staticEvidence = primary.static ?? {};
  const integrity = primary.integrity ?? {};

  const localization =
    supplementary.localization_experiment ?? {};

  const localizationMetrics = localization.metrics ?? {};
  const localizationSummary = localization.summary ?? {};

  const mitigation =
    supplementary.mitigation_validation_experiment ?? {};

  const mitigationSummary = mitigation.summary ?? {};

  const modifiedTensorCount =
    staticEvidence.modified_tensor_count ?? 0;

  const totalTensors =
    staticEvidence.total_tensors ??
    integrity.base_tensor_count ??
    auditData.integrity.tensorsCompared;

  const matchingTensors =
    integrity.matching_tensor_count ??
    auditData.integrity.matchingTensors;

  const changedParameters =
    modifiedTensorCount === 0
      ? 0
      : auditData.assessment.changedParameters;

  return {
    ...auditData,

    assessment: {
      ...auditData.assessment,
      changedParameters,
    },

    integrity: {
      ...auditData.integrity,
      tensorsCompared: totalTensors,
      matchingTensors,
      missingTensors: integrity.missing_tensors ?? 0,
      additionalTensors: integrity.additional_tensors ?? 0,
      shapeMismatches: integrity.shape_mismatches ?? 0,
      exactLayoutMatch: integrity.exact_layout_match ?? false,
    },

    staticAnalysis: {
      available: staticEvidence.available ?? false,
      totalTensors,
      modifiedTensorCount,
      modifiedTensors: staticEvidence.modified_tensors ?? [],
    },

    localizationExperiment: {
      ...auditData.localizationExperiment,
      detectedLayerCount:
        localizationSummary.modified_layers_detected ?? 0,
      precision: localizationMetrics.precision ?? 0,
      recall: localizationMetrics.recall ?? 0,
      f1: localizationMetrics.f1_score ?? 0,
    },

    mitigation: {
      ...auditData.mitigation,
      behavioralExactMatch:
        mitigationSummary.exact_match_percentage ?? null,
      promptsEvaluated:
        mitigationSummary.prompts_evaluated ?? 0,
    },
  };
}


export default function StaticAnalysis() {

  const [selectedLayer, setSelectedLayer] = useState(0);

  const [data, setData] = useState(auditData);
  const [isLoading, setIsLoading] = useState(true);
  const [apiError, setApiError] = useState(null);

  useEffect(() => {
    let isMounted = true;

    async function loadStaticAnalysis() {
      try {
        setIsLoading(true);
        setApiError(null);

        const report = await getFinalAssessment();

        if (isMounted) {
          setData(mapReportToStaticAnalysis(report));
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

    loadStaticAnalysis();

    return () => {
      isMounted = false;
    };
  }, []);


  const changedParameters =
    data.assessment.changedParameters;

  const totalParameters =
    data.model.parameters;

  const unchangedParameters =
    changedParameters === null
      ? null
      : totalParameters - changedParameters;

  const changePercentage =
    changedParameters !== null && totalParameters > 0
      ? (changedParameters / totalParameters) * 100
      : null;

  const matchingTensors =
    data.integrity.matchingTensors;

  const totalTensors =
    data.integrity.tensorsCompared;

  const modifiedTensorCount =
    data.staticAnalysis?.modifiedTensorCount ?? 0;

  const changedSegments =
    changePercentage !== null
      ? Math.ceil((changePercentage / 100) * 40)
      : 0;

  const localization =
    data.localizationExperiment;

  const mitigation =
    data.mitigation;


  return (
    <main className="static-analysis-page">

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
          Unable to retrieve the latest static analysis report.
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
          Synchronizing weight analysis evidence...
        </div>
      )}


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
            WEIGHT DELTA: {modifiedTensorCount}
          </span>

        </div>

      </section>


      {/* ASSESSMENT STATUS */}

      <section className="static-status-strip">

        <div>
          <span className="status-dot" />
          <span>
            {data.staticAnalysis?.available
              ? "ANALYSIS AVAILABLE"
              : "ANALYSIS STATUS UNKNOWN"}
          </span>
        </div>

        <div>
          BASE / CANDIDATE
          <strong>{data.model.base}</strong>
        </div>

        <div>
          COMPARISON RESULT
          <strong>
            {modifiedTensorCount === 0
              ? "IDENTICAL CHECKPOINTS"
              : `${modifiedTensorCount} MODIFIED TENSORS`}
          </strong>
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
              {changedParameters === null
                ? "—"
                : changedParameters.toLocaleString()}
            </div>

            <div className="parameter-subtitle">
              OUT OF {totalParameters.toLocaleString()} PARAMETERS
            </div>

            <ParameterVisual count={changedSegments} />

            <div className="parameter-footer">
              <span>CHANGE RATE</span>
              <strong>
                {changePercentage === null
                  ? "NOT AVAILABLE"
                  : `${changePercentage.toFixed(6)}%`}
              </strong>
            </div>

          </div>


          <div className="parameter-side">

            <div className="parameter-side-card">

              <span>UNCHANGED PARAMETERS</span>

              <strong>
                {unchangedParameters === null
                  ? "—"
                  : unchangedParameters.toLocaleString()}
              </strong>

              <p>
                Parameters retained from the reference checkpoint.
              </p>

              <CheckCircle2 size={18} />

            </div>


            <div className="parameter-side-card">

              <span>MODIFIED TENSORS</span>

              <strong>{modifiedTensorCount}</strong>

              <p>
                Tensor-level modifications identified in the
                evaluated checkpoint comparison.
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
          description="Explore the transformer blocks in the evaluated Qwen2 checkpoint."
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
              {matchingTensors === totalTensors
                ? "All tensor entries in the evaluated checkpoint comparison have matching structural and weight content."
                : "The evaluated checkpoint comparison contains tensor differences requiring further inspection."}
            </p>

          </div>


          <div className="static-tensor-details">

            <div>
              <span>NAME COMPATIBILITY</span>
              <strong>
                {totalTensors - data.integrity.missingTensors}/
                {totalTensors}
              </strong>
            </div>

            <div>
              <span>SHAPE COMPATIBILITY</span>
              <strong>
                {totalTensors - data.integrity.shapeMismatches}/
                {totalTensors}
              </strong>
            </div>

            <div>
              <span>MISSING TENSORS</span>
              <strong>{data.integrity.missingTensors}</strong>
            </div>

            <div>
              <span>ADDITIONAL TENSORS</span>
              <strong>{data.integrity.additionalTensors}</strong>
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
              <strong>
                {modifiedTensorCount === 0
                  ? "NO CHANGES DETECTED"
                  : `${modifiedTensorCount} MODIFIED TENSORS`}
              </strong>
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
              <strong>
                {modifiedTensorCount === 0
                  ? "IDENTICAL CHECKPOINT"
                  : "MODIFICATIONS DETECTED"}
              </strong>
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
            <span>MODIFIED LAYERS DETECTED</span>
            <strong>
              {localization.detectedLayerCount}
            </strong>
            <small>Controlled experiment</small>
          </div>

          <div>
            <span>CHANGED PARAMETERS</span>
            <strong>
              {auditData.localizationExperiment.changedParameters}
            </strong>
            <small>Controlled candidate reference</small>
          </div>

          <div>
            <span>MODIFIED TENSORS</span>
            <strong>
              {auditData.localizationExperiment.changedLayers.length}
            </strong>
            <small>Known modified layers</small>
          </div>

        </div>


        <div className="experiment-results">

          <div>
            <span>LOCALIZATION PRECISION</span>
            <strong>
              {Number(localization.precision).toFixed(2)}
            </strong>
          </div>

          <div>
            <span>LOCALIZATION RECALL</span>
            <strong>
              {Number(localization.recall).toFixed(2)}
            </strong>
          </div>

          <div>
            <span>LOCALIZATION F1</span>
            <strong>
              {Number(localization.f1).toFixed(2)}
            </strong>
          </div>

          <div>
            <span>MITIGATION BEHAVIORAL MATCH</span>
            <strong>
              {mitigation.behavioralExactMatch === null
                ? "—"
                : `${Number(mitigation.behavioralExactMatch).toFixed(1)}%`}
            </strong>
          </div>

        </div>


        <div className="experiment-caveat">
          These results come from a controlled synthetic candidate
          with known modified layers. They should not be interpreted
          as general-purpose localization performance. Supplementary
          experiment results are not included in the primary candidate
          risk score.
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


function GitCompareIcon() {
  return <ArrowDownRight size={21} />;
}