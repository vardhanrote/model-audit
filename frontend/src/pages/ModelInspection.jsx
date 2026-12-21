import { useEffect, useState } from "react";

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

import { auditData } from "../data/auditData";
import { getFinalAssessment } from "../services/api";


const layers = Array.from({ length: 24 }, (_, index) => ({
  id: index,
  name: `model.layers.${index}`,
  attention: "self_attn",
  mlp: "mlp",
}));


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


const BASE_FINGERPRINT =
  "88c142557820ccad55bb59756bfcfcf891de9cc6202816bd346445188a0ed342";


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
  selectedLayer,
  setSelectedLayer,
}) {
  return (
    <div className="inspection-architecture">
      <div className="inspection-architecture-labels">
        <span>INPUT EMBEDDING</span>
        <span>24 TRANSFORMER BLOCKS</span>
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

    tensorsCompared:
      integrityData.base_tensor_count ??
      auditData.integrity.tensorsCompared,

    matchingTensors:
      integrityData.matching_tensor_count ??
      auditData.integrity.matchingTensors,

    missingTensors:
      integrityData.missing_tensors ??
      auditData.integrity.missingTensors,

    additionalTensors:
      integrityData.additional_tensors ??
      auditData.integrity.additionalTensors,

    shapeMismatches:
      integrityData.shape_mismatches ?? 0,

    exactLayoutMatch:
      integrityData.exact_layout_match ??
      auditData.assessment.exactLayoutMatch,

    candidateTensorCount:
      integrityData.candidate_tensor_count ??
      auditData.integrity.tensorsCompared,

    classification:
      assessment.classification ?? "UNAVAILABLE",
  };
}


export default function ModelInspection() {
  const [selectedLayer, setSelectedLayer] = useState(0);

  const [activeCheckpoint, setActiveCheckpoint] = useState("base");

  const [inspection, setInspection] = useState({
    available: false,
    tensorsCompared: auditData.integrity.tensorsCompared,
    matchingTensors: auditData.integrity.matchingTensors,
    missingTensors: auditData.integrity.missingTensors,
    additionalTensors: auditData.integrity.additionalTensors,
    shapeMismatches: 0,
    exactLayoutMatch: auditData.assessment.exactLayoutMatch,
    candidateTensorCount: auditData.integrity.tensorsCompared,
    classification: auditData.assessment.classification,
  });

  const [isLoading, setIsLoading] = useState(true);

  const [apiError, setApiError] = useState(null);


  useEffect(() => {
    let isMounted = true;

    async function loadInspectionData() {
      try {
        setIsLoading(true);
        setApiError(null);

        const report = await getFinalAssessment();

        if (isMounted) {
          setInspection(mapReportToInspection(report));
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

    loadInspectionData();

    return () => {
      isMounted = false;
    };
  }, []);


  const {
    model,
  } = auditData;

  const selectedLayerData = layers[selectedLayer];

  const checkpointName =
    activeCheckpoint === "base"
      ? model.base
      : model.candidate;

  const matchingPercentage =
    inspection.tensorsCompared > 0
      ? (
          (inspection.matchingTensors /
            inspection.tensorsCompared) *
          100
        ).toFixed(1)
      : "0.0";


  return (
    <main className="inspection-page">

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
          Unable to retrieve the latest inspection evidence.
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
          Synchronizing checkpoint integrity evidence...
        </div>
      )}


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

            <strong>MA / 001</strong>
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
            : "REFERENCE DATA"}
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
                : "SYNTHETIC CANDIDATE"}
            </span>

            <h2>{checkpointName}</h2>

            <p>
              {model.architecture} architecture ·
              Open-weight transformer model
            </p>
          </div>
        </div>

        <div className="inspection-identity-status">
          <span>CHECKPOINT COMPARISON</span>

          <strong>
            {inspection.exactLayoutMatch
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
            value={model.architecture}
          />

          <MetadataItem
            label="PARAMETERS"
            value={`${(model.parameters / 1e6).toFixed(2)}M`}
          />

          <MetadataItem
            label="BASE TENSORS"
            value={inspection.tensorsCompared.toLocaleString()}
          />

          <MetadataItem
            label="CANDIDATE TENSORS"
            value={inspection.candidateTensorCount.toLocaleString()}
          />

          <MetadataItem
            label="TRANSFORMER LAYERS"
            value={model.layers}
          />

          <MetadataItem
            label="PRECISION"
            value={model.precision}
          />

          <MetadataItem
            label="MODEL FAMILY"
            value="Qwen2"
          />

          <MetadataItem
            label="SHAPE MISMATCHES"
            value={inspection.shapeMismatches}
          />
        </div>
      </section>


      {/* ARCHITECTURE MAP */}

      <section className="inspection-section">
        <InspectionHeading
          eyebrow="02 · ARCHITECTURE EXPLORER"
          title="Transformer anatomy"
          description="Explore the 24 transformer blocks. Select an individual block to inspect its structural position."
        />

        <div className="inspection-architecture-card">
          <div className="inspection-architecture-top">
            <div>
              <span className="inspection-eyebrow">
                COMPUTATIONAL GRAPH
              </span>

              <h3>Qwen2 transformer stack</h3>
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
              {inspection.matchingTensors} of{" "}
              {inspection.tensorsCompared} tensors matched
            </h3>

            <p>
              {inspection.missingTensors} missing,{" "}
              {inspection.additionalTensors} additional and{" "}
              {inspection.shapeMismatches} shape mismatches.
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
            <strong>{inspection.matchingTensors}</strong>
          </div>

          <div>
            <span>Missing tensors</span>
            <strong>{inspection.missingTensors}</strong>
          </div>

          <div>
            <span>Additional tensors</span>
            <strong>{inspection.additionalTensors}</strong>
          </div>

          <div>
            <span>Layout compatibility</span>
            <strong>
              {inspection.exactLayoutMatch ? "EXACT" : "DIFFERENT"}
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
          description="A recorded digest used to identify the inspected base checkpoint."
        />

        <div className="inspection-fingerprint-card">
          <div className="inspection-fingerprint-heading">
            <Fingerprint size={20} />

            <span>BASE CHECKPOINT · SHA-256</span>
          </div>

          <code>{BASE_FINGERPRINT}</code>

          <div className="inspection-fingerprint-footer">
            <span>
              <CheckCircle2 size={14} />
              Recorded during base checkpoint self-check
            </span>

            <span>64 HEX CHARACTERS</span>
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
            This page combines verified checkpoint metadata with
            live structural comparison evidence from the consolidated
            report. The checkpoint selector changes the displayed
            identity, while the integrity measurements represent the
            comparison between both checkpoints. The architecture
            explorer is based on the inspected Qwen2 configuration.
            Individual tensor browsing and candidate fingerprint
            retrieval are not yet exposed by the API.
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
          MODEL STRUCTURE · QWEN2 · 24 LAYERS
        </span>
      </footer>

    </main>
  );
}