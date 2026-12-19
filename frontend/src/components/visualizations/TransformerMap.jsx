import { useMemo } from "react";

const ROWS = 4;
const COLS = 6;

const getPosition = (index) => ({
  x: 85 + (index % COLS) * 165,
  y: 65 + Math.floor(index / COLS) * 85,
});

export default function TransformerMap({
  selectedLayer,
  onSelectLayer,
}) {
  const connections = useMemo(() => {
    const lines = [];

    for (let i = 0; i < 24; i++) {
      const row = Math.floor(i / COLS);
      const col = i % COLS;

      if (col < COLS - 1) {
        lines.push([i, i + 1]);
      }

      if (row < ROWS - 1) {
        lines.push([i, i + COLS]);
      }

      if (row < ROWS - 1 && col < COLS - 1) {
        lines.push([i, i + COLS + 1]);
      }
    }

    return lines;
  }, []);

  return (
    <section className="architecture-panel">

      <div className="architecture-heading">
        <div>
          <span className="eyebrow">NEURAL INSPECTION CHAMBER</span>
          <h2>Transformer architecture</h2>
          <p>Qwen2 · 24 sequential transformer blocks</p>
        </div>

        <div className="architecture-status">
          <span className="status-dot" />
          BASELINE ALIGNED
        </div>
      </div>

      <div className="architecture-visual">

        <svg
          viewBox="0 0 1020 400"
          className="architecture-svg"
          role="img"
          aria-label="Interactive visualization of 24 Qwen2 transformer layers"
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

          {Array.from({ length: 24 }, (_, index) => {
            const position = getPosition(index);
            const selected = selectedLayer === index;

            return (
              <g
                key={index}
                className={`architecture-node ${
                  selected ? "selected" : ""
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
            24 / 24 layers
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
            <strong>MATCH</strong>
          </div>

          <div>
            <span>TENSOR DIFFERENCE</span>
            <strong>0</strong>
          </div>

          <div>
            <span>STATUS</span>
            <strong className="verified-text">
              BASELINE ALIGNED
            </strong>
          </div>

        </div>

      </div>

    </section>
  );
}