// Run with: npm test   (uses Node's built-in test runner, no extra packages)
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  getChangedLayerIndex,
  getChangedBlockIndices,
} from "./activationLayers.js";


test("layer_N from the report maps to block N-1", () => {
  assert.equal(getChangedLayerIndex({ layer: "layer_1" }), 0);
  assert.equal(getChangedLayerIndex({ layer: "layer_5" }), 4);
  assert.equal(getChangedLayerIndex({ layer: "layer_24" }), 23);
});

test("embedding output is not a transformer block", () => {
  assert.equal(getChangedLayerIndex({ layer: "embedding_output" }), null);
  assert.equal(getChangedLayerIndex({ layer_index: 0 }), null);
});

test("numeric hidden-state indices are shifted the same way", () => {
  assert.equal(getChangedLayerIndex({ layer_index: 5 }), 4);
  assert.equal(getChangedLayerIndex("layer_12"), 11);
});

test("changed blocks are de-duplicated and kept in range", () => {
  const raw = [
    { layer: "layer_5", relative_activation_change: 0.3 },
    { layer: "layer_5" },
    { layer: "embedding_output" },
    { layer: "layer_24" },
    { layer: "layer_99" },
  ];

  assert.deepEqual(getChangedBlockIndices(raw, 24), [4, 23]);
});
