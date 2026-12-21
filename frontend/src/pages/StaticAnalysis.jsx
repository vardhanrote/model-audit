import { useMemo, useState } from "react";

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

import AuditStatusNotice from "../components/common/AuditStatusNotice";
import {
  useAuditReport,
  useModelInfo,
  useStageReport,
} from "../hooks/useAuditSelection";
import {
  NOT_AVAILABLE,
  countParameters,
  display,
  getLayerModifications,
  sumChangedParameters,
} from "../utils/reportData";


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


function LayerMap({
  selectedLayer,
  onSelectLayer,
  layerCount,
  layerModifications,
}) {
  if (!layerCount) {
    return (
      <div className="static-layer-map">
        <p>Layer count not available in this audit&apos;s reports.</p>
      </div>
    );
  }

  return (
    <div className="static-layer-map">

      <div className="static-layer-map-labels">
        <span>INPUT</span>
        <span>TRANSFORMER DEPTH</span>
        <span>OUTPUT</span>
      </div>

      <div className="static-layer-grid">
        {Array.from({ length: layerCount }, (_, index) => {
          const modified = Boolean(layerModifications[index]);

          return (
            <button
              key={index}
              className={`static-layer-block ${
                selectedLayer === index ? "selected" : ""
              }`}
              style={
                modified
                  ? { background: "#8A3B2B", borderColor: "#A84432" }
                  : undefined
              }
              onClick={() => onSelectLayer(index)}
              title={`Inspect transformer layer ${index}`}
            >
              <span>{String(index).padStart(2, "0")}</span>
              <small style={modified ? { color: "#F5F2E9" } : undefined}>
                {modified ? "MODIFIED" : "ALIGNED"}
              </small>
            </button>
          );
        })}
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


// Values missing from the report stay null and are shown as
// "Not available"; nothing is filled in from sample data.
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

  const modifiedTensors = Array.isArray(staticEvidence.modified_tensors)
    ? staticEvidence.modified_tensors
    : [];

  const modifiedTensorCount =
    staticEvidence.modified_tensor_count ?? modifiedTensors.length;

  const totalTensors =
    staticEvidence.total_tensors ??
    integrity.base_tensor_count ??
    null;

  return {
    integrity: {
      tensorsCompared: totalTensors,
      missingTensors: integrity.missing_tensors ?? null,
      additionalTensors: integrity.additional_tensors ?? null,
      shapeMismatches: integrity.shape_mismatches ?? null,
      exactLayoutMatch: integrity.exact_layout_match ?? null,
    },

    staticAnalysis: {
      available: staticEvidence.available ?? false,
      totalTensors,
      modifiedTensorCount,
      modifiedTensors,
      changedParameters: sumChangedParameters(staticEvidence.modified_tensors),
      layerModifications: getLayerModifications(modifiedTensors),
    },

    localizationExperiment: {
      available: localization.available === true,
      detectedLayerCount:
        localizationSummary.modified_layers_detected ?? null,
      layersAnalyzed: localizationSummary.total_layers_analyzed ?? null,
      truePositives: localizationMetrics.true_positives ?? null,
      precision: localizationMetrics.precision ?? null,
      recall: localizationMetrics.recall ?? null,
      f1: localizationMetrics.f1_score ?? null,
    },

    mitigation: {
      available: mitigation.available === true,
      behavioralExactMatch:
        mitigationSummary.exact_match_percentage ?? null,
      promptsEvaluated:
        mitigationSummary.prompts_evaluated ?? null,
    },
  };
}


const formatFixed = (digits) => (value) => Number(value).toFixed(digits);


export default function StaticAnalysis() {

  const [selectedLayer, setSelectedLayer] = useState(0);

  const { state, report } = useAuditReport("static");
  const model = useModelInfo();
  const layerCount = model.layerCount;

  // Total parameter count is only in the static analysis stage report.
  const { data: staticReport } = useStageReport("static");
  const totalParameters = countParameters(staticReport);

  const data = useMemo(
    () => (report ? mapReportToStaticAnalysis(report) : null),
    [report]
  );

  if (state !== "ready") {
    return (
      <main className="static-analysis-page">
        <AuditStatusNotice state={state} stage="static" />
      </main>
    );
  }


  const changedParameters =
    data.staticAnalysis.changedParameters;

  const unchangedParameters =
    changedParameters === null || totalParameters === null
      ? null
      : totalParameters - changedParameters;

  const changePercentage =
    changedParameters !== null && totalParameters > 0
      ? (changedParameters / totalParameters) * 100
      : null;

  const totalTensors =
    data.integrity.tensorsCompared;

  const modifiedTensorCount =
    data.staticAnalysis.modifiedTensorCount ?? 0;

  // Tensors whose weights are identical (not just name and shape).
  const matchingTensors =
    totalTensors === null ? null : totalTensors - modifiedTensorCount;

  const layerModifications = data.staticAnalysis.layerModifications;
  const selectedModification = layerModifications[selectedLayer];
  const modifiedLayerCount = Object.keys(layerModifications).length;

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
          <strong>
            {display(model.base.name)} / {display(model.candidate.name)}
          </strong>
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
                ? NOT_AVAILABLE
                : changedParameters.toLocaleString()}
            </div>

            <div className="parameter-subtitle">
              OUT OF{" "}
              {display(totalParameters, (value) => value.toLocaleString())}{" "}
              PARAMETERS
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
                  ? NOT_AVAILABLE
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
          description={`Explore the transformer blocks in the evaluated ${display(model.architecture)} checkpoint.`}
        />


        <div className="static-layer-container">

          <div className="static-layer-header">

            <div>
              <span>ARCHITECTURE</span>
              <strong>
                {display(model.modelType, (v) => String(v).toUpperCase())} ·{" "}
                {display(layerCount)} BLOCKS
              </strong>
            </div>

            <div className="layer-status">
              <CheckCircle2 size={15} />
              {modifiedLayerCount === 0
                ? "BASELINE ALIGNED"
                : `${modifiedLayerCount} BLOCKS MODIFIED`}
            </div>

          </div>


          <LayerMap
            selectedLayer={selectedLayer}
            onSelectLayer={setSelectedLayer}
            layerCount={layerCount}
            layerModifications={layerModifications}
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
                  <strong>{selectedModification ? "MODIFIED" : "MATCH"}</strong>
                </div>

                <div>
                  <span>PARAMETER DELTA</span>
                  <strong>
                    {(selectedModification?.changedParameters ?? 0).toLocaleString()}
                  </strong>
                </div>

                <div>
                  <span>INTEGRITY</span>
                  <strong>
                    {selectedModification
                      ? `${selectedModification.tensors.length} TENSORS CHANGED`
                      : "ALIGNED"}
                  </strong>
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
                {display(matchingTensors)}
                <small>/{display(totalTensors)}</small>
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
              {modifiedTensorCount === 0
                ? "All tensor entries in the evaluated checkpoint comparison have matching structural and weight content."
                : "The evaluated checkpoint comparison contains tensor differences requiring further inspection."}
            </p>

          </div>


          <div className="static-tensor-details">

            <div>
              <span>NAME COMPATIBILITY</span>
              <strong>
                {totalTensors === null || data.integrity.missingTensors === null
                  ? NOT_AVAILABLE
                  : `${totalTensors - data.integrity.missingTensors}/${totalTensors}`}
              </strong>
            </div>

            <div>
              <span>SHAPE COMPATIBILITY</span>
              <strong>
                {totalTensors === null || data.integrity.shapeMismatches === null
                  ? NOT_AVAILABLE
                  : `${totalTensors - data.integrity.shapeMismatches}/${totalTensors}`}
              </strong>
            </div>

            <div>
              <span>MISSING TENSORS</span>
              <strong>{display(data.integrity.missingTensors)}</strong>
            </div>

            <div>
              <span>ADDITIONAL TENSORS</span>
              <strong>{display(data.integrity.additionalTensors)}</strong>
            </div>

          </div>

        </div>

      </section>


      {/* MODIFIED TENSORS */}

      <section className="static-tensor-section">

        <AnalysisSectionHeading
          index="03B"
          title="Modified tensor records"
          description="Each tensor whose weights differ between the checkpoints, as recorded in the report."
        />

        {data.staticAnalysis.modifiedTensors.length === 0 ? (
          <p className="report-table-empty">
            No modified tensors were reported.
          </p>
        ) : (
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Tensor</th>
                  <th>Changed parameters</th>
                  <th>Total parameters</th>
                  <th>Changed %</th>
                  <th>Relative change</th>
                </tr>
              </thead>

              <tbody>
                {data.staticAnalysis.modifiedTensors.map((tensor, index) => (
                  <tr key={`${tensor.tensor_name}-${index}`}>
                    <td className="mono">{display(tensor.tensor_name)}</td>
                    <td>{display(tensor.changed_parameters, (v) => v.toLocaleString())}</td>
                    <td>{display(tensor.total_parameters, (v) => v.toLocaleString())}</td>
                    <td>{display(tensor.changed_percentage, formatFixed(4))}</td>
                    <td>{display(tensor.relative_change, formatFixed(4))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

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
              {display(localization.detectedLayerCount)}
            </strong>
            <small>Controlled experiment</small>
          </div>

          <div>
            <span>LAYERS ANALYZED</span>
            <strong>
              {display(localization.layersAnalyzed)}
            </strong>
            <small>Controlled experiment</small>
          </div>

          <div>
            <span>TRUE POSITIVES</span>
            <strong>
              {display(localization.truePositives)}
            </strong>
            <small>Correctly localized layers</small>
          </div>

        </div>


        <div className="experiment-results">

          <div>
            <span>LOCALIZATION PRECISION</span>
            <strong>
              {display(localization.precision, formatFixed(2))}
            </strong>
          </div>

          <div>
            <span>LOCALIZATION RECALL</span>
            <strong>
              {display(localization.recall, formatFixed(2))}
            </strong>
          </div>

          <div>
            <span>LOCALIZATION F1</span>
            <strong>
              {display(localization.f1, formatFixed(2))}
            </strong>
          </div>

          <div>
            <span>MITIGATION BEHAVIORAL MATCH</span>
            <strong>
              {display(
                mitigation.behavioralExactMatch,
                (value) => `${Number(value).toFixed(1)}%`
              )}
            </strong>
          </div>

        </div>


        {!localization.available && !mitigation.available && (
          <p className="experiment-not-run">
            Supplementary experiments were not run in this audit.
          </p>
        )}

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

          {modifiedTensorCount === 0 ? (
            <>
              <h3>Zero delta does not mean zero risk.</h3>

              <p>
                The evaluated base and candidate checkpoints contain
                identical weights. This establishes that no
                modifications were detected in this comparison. It does
                not establish that the underlying model is safe, free
                from backdoors or suitable for deployment.
              </p>
            </>
          ) : (
            <>
              <h3>Weight modifications were found.</h3>

              <p>
                {modifiedTensorCount} tensor(s) differ between the base
                and candidate checkpoints
                {changedParameters !== null &&
                  ` (${changedParameters.toLocaleString()} changed parameters)`}
                . A weight difference shows where the candidate was
                changed, not whether the change is harmful; use the
                activation, behavioural and trigger evidence to judge
                its effect.
              </p>
            </>
          )}

        </div>

      </section>


      <footer className="overview-footer">
        <span>MODELAUDIT · STATIC WEIGHT ANALYSIS</span>

        <span>
          LIVE REPORT DATA · SELECTED AUDIT
        </span>
      </footer>

    </main>
  );
}


function GitCompareIcon() {
  return <ArrowDownRight size={21} />;
}