import { useMemo } from "react";

import { NOT_AVAILABLE } from "../../utils/reportData";

const COLS = 6;

const getPosition = (index) => ({
  x: 85 + (index % COLS) * 165,
  y: 65 + Math.floor(index / COLS) * 85,
});

// layerCount and architecture come from the audit's integrity report.
// layerModifications is { [block]: { tensors, changedParameters } } from
// the static analysis evidence, or null when that evidence is missing.
export default function TransformerMap({
  selectedLayer,
  onSelectLayer,
  layerCount,
  architecture,
  layerModifications,
}) {
  const count = Number.isInteger(layerCount) && layerCount > 0 ? layerCount : 0;
  const rows = Math.ceil(count / COLS);

  const connections = useMemo(() => {
    const lines = [];

    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / COLS);
      const col = i % COLS;

      if (col < COLS - 1 && i + 1 < count) {
        lines.push([i, i + 1]);
      }

      if (row < rows - 1 && i + COLS < count) {
        lines.push([i, i + COLS]);
      }

      if (row < rows - 1 && col < COLS - 1 && i + COLS + 1 < count) {
        lines.push([i, i + COLS + 1]);
      }
    }

    return lines;
  }, [count, rows]);

  const modifications = layerModifications ?? {};
  const modifiedCount = Object.keys(modifications).length;
  const selected = modifications[selectedLayer];

  const statusLabel = layerModifications === null
    ? "WEIGHT EVIDENCE NOT AVAILABLE"
    : modifiedCount === 0
      ? "BASELINE ALIGNED"
      : `${modifiedCount} BLOCKS MODIFIED`;

  const architectureLabel = architecture ?? "Architecture not available";

  if (count === 0) {
    return (
      <section className="architecture-panel">
        <div className="architecture-heading">
          <div>
            <span className="eyebrow">NEURAL INSPECTION CHAMBER</span>
            <h2>Transformer architecture</h2>
            <p>
              {architectureLabel} · layer count not available in this
              audit's reports
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="architecture-panel">

      <div className="architecture-heading">
        <div>
          <span className="eyebrow">NEURAL INSPECTION CHAMBER</span>
          <h2>Transformer architecture</h2>
          <p>{architectureLabel} · {count} sequential transformer blocks</p>
        </div>

        <div className="architecture-status">
          <span className="status-dot" />
          {statusLabel}
        </div>
      </div>

      <div className="architecture-visual">

        <svg
          viewBox={`0 0 1020 ${145 + (rows - 1) * 85}`}
          className="architecture-svg"
          role="img"
          aria-label={`Interactive visualization of ${count} transformer layers`}
        >

          <defs>
            <linearGradient
              id="connectionGradient"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#A9A69A" />
              <stop offset="100%" stopColor="#C4D15A" />
            </linearGradient>
          </defs>

          {connections.map(([start, end], index) => {
            const a = getPosition(start);
            const b = getPosition(end);

            return (
              <line
                key={index}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                className="architecture-connection"
              />
            );
          })}

          {Array.from({ length: count }, (_, index) => {
            const position = getPosition(index);
            const isSelected = selectedLayer === index;
            const isModified = Boolean(modifications[index]);

            return (
              <g
                key={index}
                className={`architecture-node ${
                  isSelected ? "selected" : ""
                }`}
                onClick={() => onSelectLayer(index)}
                role="button"
                tabIndex={0}
                aria-label={`Select transformer layer ${index}`}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" ||
                    event.key === " "
                  ) {
                    event.preventDefault();
                    onSelectLayer(index);
                  }
                }}
              >

                <circle
                  cx={position.x}
                  cy={position.y}
                  r="23"
                  className="node-ring"
                />

                <circle
                  cx={position.x}
                  cy={position.y}
                  r="15"
                  className="node-core"
                  style={isModified ? { fill: "#A84432" } : undefined}
                />

                <text
                  x={position.x}
                  y={position.y + 4}
                  textAnchor="middle"
                  className="node-label"
                >
                  {String(index).padStart(2, "0")}
                </text>

              </g>
            );
          })}

        </svg>

        <div className="architecture-legend">
          <span>
            <i className="legend-verified" />
            Verified
          </span>

          <span>
            <i className="legend-selected" />
            Selected layer
          </span>

          <span>
            {modifiedCount > 0
              ? `${modifiedCount} / ${count} blocks with modified weights`
              : `${count} / ${count} layers`}
          </span>
        </div>

      </div>

      <div className="selected-layer-panel">

        <div>
          <span className="eyebrow">
            SELECTED TRANSFORMER BLOCK
          </span>

          <h3>
            Layer {selectedLayer}
          </h3>

          <p className="mono">
            model.layers.{selectedLayer}
          </p>
        </div>

        <div className="layer-details">

          <div>
            <span>BASE / CANDIDATE</span>
            <strong>
              {layerModifications === null
                ? NOT_AVAILABLE
                : selected
                  ? "MODIFIED"
                  : "MATCH"}
            </strong>
          </div>

          <div>
            <span>CHANGED PARAMETERS</span>
            <strong>
              {layerModifications === null
                ? NOT_AVAILABLE
                : (selected?.changedParameters ?? 0).toLocaleString()}
            </strong>
          </div>

          <div>
            <span>STATUS</span>
            <strong className={selected ? undefined : "verified-text"}>
              {layerModifications === null
                ? NOT_AVAILABLE
                : selected
                  ? `${selected.tensors.length} TENSORS CHANGED`
                  : "BASELINE ALIGNED"}
            </strong>
          </div>

        </div>

      </div>

    </section>
  );
}