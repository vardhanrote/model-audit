import { useMemo, useState } from "react";

import {
  CheckCircle2,
  CircleDot,
  Cpu,
  Database,
  Fingerprint,
  Network,
  ScanSearch,
  ShieldCheck,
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
} from "../utils/reportData";


function buildLayers(layerCount) {
  return Array.from({ length: layerCount ?? 0 }, (_, index) => ({
    id: index,
    name: `model.layers.${index}`,
    attention: "self_attn",
    mlp: "mlp",
  }));
}


const tensorGroups = [
  {
    name: "Embedding layer",
    tensors: "Token embeddings",
    status: "ARCHITECTURE GROUP",
  },
  {
    name: "Attention projections",
    tensors: "Q / K / V / O projections",
    status: "ARCHITECTURE GROUP",
  },
  {
    name: "Feed-forward network",
    tensors: "Gate / Up / Down projections",
    status: "ARCHITECTURE GROUP",
  },
  {
    name: "Normalization",
    tensors: "Layer normalization weights",
    status: "ARCHITECTURE GROUP",
  },
  {
    name: "Output projection",
    tensors: "Language model head",
    status: "ARCHITECTURE GROUP",
  },
];


function InspectionHeading({ eyebrow, title, description }) {
  return (
    <div className="inspection-heading">
      <span className="inspection-eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  );
}


function MetadataItem({ label, value }) {
  return (
    <div className="inspection-metadata-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}


function TransformerArchitecture({
  layers,
  selectedLayer,
  setSelectedLayer,
}) {
  if (layers.length === 0) {
    return (
      <div className="inspection-architecture">
        <p>Layer count not available in this audit&apos;s reports.</p>
      </div>
    );
  }

  return (
    <div className="inspection-architecture">
      <div className="inspection-architecture-labels">
        <span>INPUT EMBEDDING</span>
        <span>{layers.length} TRANSFORMER BLOCKS</span>
        <span>OUTPUT HEAD</span>
      </div>

      <div className="inspection-embedding-node">
        <Database size={16} />
        <span>Token Embeddings</span>
      </div>

      <div className="inspection-connection" />

      <div className="inspection-layer-grid">
        {layers.map((layer) => (
          <button
            type="button"
            key={layer.id}
            className={`inspection-layer-node ${
              selectedLayer === layer.id ? "selected" : ""
            }`}
            onClick={() => setSelectedLayer(layer.id)}
            title={`Inspect transformer layer ${layer.id}`}
          >
            <span className="inspection-layer-index">
              {String(layer.id).padStart(2, "0")}
            </span>

            <span className="inspection-layer-dot" />

            <span className="inspection-layer-name">
              L{layer.id}
            </span>
          </button>
        ))}
      </div>

      <div className="inspection-connection" />

      <div className="inspection-output-node">
        <Network size={16} />
        <span>Language Model Head</span>
      </div>
    </div>
  );
}


function mapReportToInspection(report) {
  const evidence = report?.primary_candidate_evidence ?? {};
  const integrityData = evidence.integrity ?? {};
  const assessment = report?.overall_assessment ?? {};

  return {
    available: integrityData.available ?? false,

    tensorsCompared: integrityData.base_tensor_count ?? null,

    matchingTensors: integrityData.matching_tensor_count ?? null,

    missingTensors: integrityData.missing_tensors ?? null,

    additionalTensors: integrityData.additional_tensors ?? null,

    shapeMismatches: integrityData.shape_mismatches ?? null,

    exactLayoutMatch: integrityData.exact_layout_match ?? null,

    candidateTensorCount: integrityData.candidate_tensor_count ?? null,

    classification:
      assessment.classification ?? "UNAVAILABLE",
  };
}


export default function ModelInspection() {
  const [selectedLayer, setSelectedLayer] = useState(0);

  const [activeCheckpoint, setActiveCheckpoint] = useState("base");

  const { state, report, auditId } = useAuditReport("integrity");
  const model = useModelInfo();
  const layers = useMemo(() => buildLayers(model.layerCount), [model.layerCount]);

  // Parameter count is only in the static analysis report.
  const { data: staticReport, loading: staticLoading } =
    useStageReport("static");
  const parameterCount = countParameters(staticReport);

  const inspection = useMemo(
    () => (report ? mapReportToInspection(report) : null),
    [report]
  );

  if (state !== "ready") {
    return (
      <main className="inspection-page">
        <AuditStatusNotice state={state} stage="integrity" />
      </main>
    );
  }


  const selectedLayerData = layers[selectedLayer] ?? {
    name: NOT_AVAILABLE,
  };

  const checkpoint =
    activeCheckpoint === "base"
      ? model.base
      : model.candidate;

  const checkpointName = display(checkpoint.name);

  const matchingPercentage =
    inspection.tensorsCompared > 0 && inspection.matchingTensors !== null
      ? (
          (inspection.matchingTensors /
            inspection.tensorsCompared) *
          100
        ).toFixed(1)
      : "—";


  return (
    <main className="inspection-page">

      {/* HEADER */}

      <header className="inspection-header">
        <div className="inspection-breadcrumb">
          MODEL AUDIT <span>/</span> MODEL INSPECTION
        </div>

        <div className="inspection-header-content">
          <div>
            <span className="inspection-eyebrow">
              CHECKPOINT INTELLIGENCE · 01
            </span>

            <h1>Inside the model.</h1>

            <p>
              Inspect model architecture, checkpoint identity,
              tensor compatibility and transformer-level structure.
            </p>
          </div>

          <div className="inspection-header-stamp">
            <Fingerprint size={25} />

            <span>MODEL FINGERPRINT</span>

            <strong title={auditId}>
              {auditId ? auditId.slice(0, 8).toUpperCase() : NOT_AVAILABLE}
            </strong>
          </div>
        </div>
      </header>


      {/* MODEL SELECTOR */}

      <section className="inspection-checkpoint-switcher">
        <div>
          <span className="inspection-eyebrow">
            CHECKPOINT UNDER INSPECTION
          </span>

          <div className="inspection-switcher-buttons">
            <button
              type="button"
              className={activeCheckpoint === "base" ? "active" : ""}
              onClick={() => setActiveCheckpoint("base")}
            >
              <Database size={16} />
              Base checkpoint
            </button>

            <button
              type="button"
              className={
                activeCheckpoint === "candidate" ? "active" : ""
              }
              onClick={() => setActiveCheckpoint("candidate")}
            >
              <ShieldCheck size={16} />
              Candidate checkpoint
            </button>
          </div>
        </div>

        <div className="inspection-switcher-status">
          <span />
          {inspection.available
            ? "LIVE INTEGRITY EVIDENCE"
            : "INTEGRITY EVIDENCE NOT AVAILABLE"}
        </div>
      </section>


      {/* MODEL IDENTITY */}

      <section className="inspection-identity">
        <div className="inspection-identity-main">
          <div className="inspection-model-icon">
            <Cpu size={28} strokeWidth={1.4} />
          </div>

          <div>
            <span className="inspection-eyebrow">
              {activeCheckpoint === "base"
                ? "BASE MODEL"
                : "CANDIDATE MODEL"}
            </span>

            <h2>{checkpointName}</h2>

            <p>
              {display(checkpoint.architecture ?? model.architecture)} ·{" "}
              {display(checkpoint.path)}
            </p>
          </div>
        </div>

        <div className="inspection-identity-status">
          <span>CHECKPOINT COMPARISON</span>

          <strong>
            {inspection.exactLayoutMatch === null
              ? NOT_AVAILABLE
              : inspection.exactLayoutMatch
                ? "STRUCTURALLY MATCHED"
                : "STRUCTURAL DIFFERENCE"}
          </strong>
        </div>
      </section>


      {/* MODEL METADATA */}

      <section className="inspection-section">
        <InspectionHeading
          eyebrow="01 · MODEL SPECIFICATION"
          title="Technical identity"
          description="Architecture and checkpoint metadata established during the local model inspection."
        />

        <div className="inspection-metadata-grid">
          <MetadataItem
            label="ARCHITECTURE"
            value={display(model.architecture)}
          />

          <MetadataItem
            label="PARAMETERS"
            value={
              staticLoading
                ? "Loading…"
                : display(parameterCount, (value) => `${(value / 1e6).toFixed(2)}M`)
            }
          />

          <MetadataItem
            label="BASE TENSORS"
            value={display(inspection.tensorsCompared, (v) => v.toLocaleString())}
          />

          <MetadataItem
            label="CANDIDATE TENSORS"
            value={display(inspection.candidateTensorCount, (v) => v.toLocaleString())}
          />

          <MetadataItem
            label="TRANSFORMER LAYERS"
            value={display(model.layerCount)}
          />

          <MetadataItem
            label="PRECISION"
            value={display(model.precision)}
          />

          <MetadataItem
            label="MODEL FAMILY"
            value={display(model.modelType)}
          />

          <MetadataItem
            label="SHAPE MISMATCHES"
            value={display(inspection.shapeMismatches)}
          />
        </div>
      </section>


      {/* ARCHITECTURE MAP */}

      <section className="inspection-section">
        <InspectionHeading
          eyebrow="02 · ARCHITECTURE EXPLORER"
          title="Transformer anatomy"
          description={`Explore the ${display(model.layerCount)} transformer blocks. Select an individual block to inspect its structural position.`}
        />

        <div className="inspection-architecture-card">
          <div className="inspection-architecture-top">
            <div>
              <span className="inspection-eyebrow">
                COMPUTATIONAL GRAPH
              </span>

              <h3>{display(model.architecture)} transformer stack</h3>
            </div>

            <div className="inspection-architecture-legend">
              <span>
                <i />
                Baseline structure
              </span>

              <span>
                <i className="selected-dot" />
                Selected layer
              </span>
            </div>
          </div>

          <TransformerArchitecture
            layers={layers}
            selectedLayer={selectedLayer}
            setSelectedLayer={setSelectedLayer}
          />

          <div className="inspection-selected-layer">
            <div>
              <span className="inspection-eyebrow">
                SELECTED TRANSFORMER BLOCK
              </span>

              <h3>
                Layer {String(selectedLayer).padStart(2, "0")}
              </h3>

              <p>{selectedLayerData.name}</p>
            </div>

            <div className="inspection-selected-components">
              <div>
                <span>ATTENTION</span>
                <strong>Self Attention</strong>
              </div>

              <div>
                <span>FEED FORWARD</span>
                <strong>MLP</strong>
              </div>

              <div>
                <span>STRUCTURAL STATUS</span>
                <strong>Present in architecture</strong>
              </div>
            </div>
          </div>
        </div>
      </section>


      {/* INTEGRITY */}

      <section className="inspection-section">
        <InspectionHeading
          eyebrow="03 · CHECKPOINT INTEGRITY"
          title="Tensor compatibility"
          description="Structural comparison between the base checkpoint and the evaluated candidate."
        />

        <div className="inspection-integrity-banner">
          <div className="inspection-integrity-icon">
            <CheckCircle2 size={25} />
          </div>

          <div>
            <span className="inspection-eyebrow">
              STRUCTURAL VERIFICATION
            </span>

            <h3>
              {display(inspection.matchingTensors)} of{" "}
              {display(inspection.tensorsCompared)} tensors matched
            </h3>

            <p>
              {display(inspection.missingTensors)} missing,{" "}
              {display(inspection.additionalTensors)} additional and{" "}
              {display(inspection.shapeMismatches)} shape mismatches.
            </p>
          </div>

          <div className="inspection-integrity-percentage">
            {matchingPercentage}
            <span>%</span>
          </div>
        </div>

        <div className="inspection-integrity-grid">
          <div>
            <span>Matching tensors</span>
            <strong>{display(inspection.matchingTensors)}</strong>
          </div>

          <div>
            <span>Missing tensors</span>
            <strong>{display(inspection.missingTensors)}</strong>
          </div>

          <div>
            <span>Additional tensors</span>
            <strong>{display(inspection.additionalTensors)}</strong>
          </div>

          <div>
            <span>Layout compatibility</span>
            <strong>
              {inspection.exactLayoutMatch === null
                ? NOT_AVAILABLE
                : inspection.exactLayoutMatch
                  ? "EXACT"
                  : "DIFFERENT"}
            </strong>
          </div>
        </div>
      </section>


      {/* TENSOR STRUCTURE */}

      <section className="inspection-section">
        <InspectionHeading
          eyebrow="04 · STRUCTURAL COMPONENTS"
          title="Tensor group inspection"
          description="A high-level view of the principal architectural tensor groups."
        />

        <div className="inspection-tensor-table">
          <div className="inspection-tensor-header">
            <span>COMPONENT</span>
            <span>STRUCTURAL CONTENT</span>
            <span>REFERENCE</span>
          </div>

          {tensorGroups.map((group) => (
            <div className="inspection-tensor-row" key={group.name}>
              <strong>{group.name}</strong>

              <span>{group.tensors}</span>

              <div>
                <CircleDot size={14} />
                {group.status}
              </div>
            </div>
          ))}
        </div>

        <div className="inspection-table-note">
          <CircleDot size={14} />

          <span>
            Component groups are an architectural summary, not
            independent tensor-level verification results.
          </span>
        </div>
      </section>


      {/* FINGERPRINT */}

      <section className="inspection-section">
        <InspectionHeading
          eyebrow="05 · CHECKPOINT IDENTITY"
          title="Cryptographic fingerprint"
          description="The SHA-256 digest recorded for the selected checkpoint during the integrity self-check."
        />

        <div className="inspection-fingerprint-card">
          <div className="inspection-fingerprint-heading">
            <Fingerprint size={20} />

            <span>
              {activeCheckpoint === "base" ? "BASE" : "CANDIDATE"}{" "}
              CHECKPOINT · SHA-256
            </span>
          </div>

          <code>{display(checkpoint.hash)}</code>

          <div className="inspection-fingerprint-footer">
            <span>
              <CheckCircle2 size={14} />
              {checkpoint.hashFile
                ? `${checkpoint.hashFile}${
                    checkpoint.hashFileCount > 1
                      ? ` (1 of ${checkpoint.hashFileCount} files)`
                      : ""
                  }`
                : "Not recorded in this audit's integrity report"}
            </span>

            <span>
              {checkpoint.hash ? `${checkpoint.hash.length} HEX CHARACTERS` : ""}
            </span>
          </div>
        </div>
      </section>


      {/* NOTICE */}

      <section className="inspection-notice">
        <div>
          <ScanSearch size={20} />
        </div>

        <div>
          <span className="inspection-eyebrow">
            INSPECTION SCOPE
          </span>

          <p>
            This page combines checkpoint metadata from the audit&apos;s
            integrity self-check with structural comparison evidence
            from the consolidated report. The checkpoint selector
            changes the displayed identity and fingerprint, while the
            integrity measurements represent the comparison between
            both checkpoints. The architecture explorer uses the layer
            count from the checkpoint configuration. Individual tensor
            browsing is not yet exposed by the API.
          </p>
        </div>
      </section>


      {/* FOOTER */}

      <footer className="inspection-footer">
        <div>
          <span className="inspection-footer-symbol">M.</span>

          <div>
            <strong>ModelAudit</strong>
            <p>Checkpoint intelligence workspace</p>
          </div>
        </div>

        <span>
          MODEL STRUCTURE · {display(model.modelType, (v) => String(v).toUpperCase())}{" "}
          · {display(model.layerCount)} LAYERS
        </span>
      </footer>

    </main>
  );
}