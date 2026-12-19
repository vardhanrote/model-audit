import { useState } from "react";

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

const layers = Array.from({ length: 24 }, (_, index) => ({
  id: index,
  name: `model.layers.${index}`,
  attention: `self_attn`,
  mlp: `mlp`,
}));

const tensorGroups = [
  {
    name: "Embedding layer",
    tensors: "Token embeddings",
    status: "MATCHED",
  },
  {
    name: "Attention projections",
    tensors: "Q / K / V / O projections",
    status: "MATCHED",
  },
  {
    name: "Feed-forward network",
    tensors: "Gate / Up / Down projections",
    status: "MATCHED",
  },
  {
    name: "Normalization",
    tensors: "Layer normalization weights",
    status: "MATCHED",
  },
  {
    name: "Output projection",
    tensors: "Language model head",
    status: "MATCHED",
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

function TransformerArchitecture({ selectedLayer, setSelectedLayer }) {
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

export default function ModelInspection() {
  const [selectedLayer, setSelectedLayer] = useState(0);
  const [activeCheckpoint, setActiveCheckpoint] = useState("base");

  const selectedLayerData = layers[selectedLayer];

  const {
    model,
    integrity,
    assessment,
  } = auditData;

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
          STRUCTURAL DATA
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

            <h2>{model.base}</h2>

            <p>
              {model.architecture} architecture ·
              Open-weight transformer model
            </p>
          </div>
        </div>

        <div className="inspection-identity-status">
          <span>CHECKPOINT COMPARISON</span>

          <strong>
            {assessment.exactLayoutMatch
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
            label="TENSOR COUNT"
            value={model.tensors.toLocaleString()}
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
              {integrity.matchingTensors} of{" "}
              {integrity.tensorsCompared} tensors matched
            </h3>

            <p>
              No missing or additional tensors were observed in the
              evaluated comparison.
            </p>
          </div>

          <div className="inspection-integrity-percentage">
            {(
              (integrity.matchingTensors /
                integrity.tensorsCompared) *
              100
            ).toFixed(0)}
            <span>%</span>
          </div>
        </div>

        <div className="inspection-integrity-grid">
          <div>
            <span>Matching tensors</span>
            <strong>{integrity.matchingTensors}</strong>
          </div>

          <div>
            <span>Missing tensors</span>
            <strong>{integrity.missingTensors}</strong>
          </div>

          <div>
            <span>Additional tensors</span>
            <strong>{integrity.additionalTensors}</strong>
          </div>

          <div>
            <span>Layout compatibility</span>
            <strong>
              {assessment.exactLayoutMatch ? "EXACT" : "DIFFERENT"}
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
            <span>COMPARISON</span>
          </div>

          {tensorGroups.map((group) => (
            <div className="inspection-tensor-row" key={group.name}>
              <strong>{group.name}</strong>

              <span>{group.tensors}</span>

              <div>
                <CheckCircle2 size={14} />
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

          <code>
            88c142557820ccad55bb59756bfcfcf891de9cc6202816bd346445188a0ed342
          </code>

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
            This page presents verified base-model metadata and
            structural comparison results from the current experiment.
            The selected candidate view does not independently load
            checkpoint metadata. Live tensor browsing, candidate
            fingerprint retrieval and per-layer weight inspection
            will be connected through the backend API.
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