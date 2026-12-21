// The activation report is keyed by hidden-state index, not block index:
//   "embedding_output" -> hidden state 0 (before any transformer block)
//   "layer_N"          -> hidden state N = output of transformer block N-1
// (see modelaudit/activation/compare.py). The layer map draws blocks
// 0..layerCount-1, so a hidden-state index N must be shown on block N-1.
// Without this shift the map highlights the block after the one that changed.

function parseHiddenStateIndex(value) {
  if (typeof value === "number") {
    return Number.isInteger(value) ? value : null;
  }

  if (typeof value === "string") {
    if (value.trim().toLowerCase().startsWith("embedding")) {
      return 0;
    }

    const match = value.match(/\d+/);
    return match ? Number(match[0]) : null;
  }

  return null;
}


export function getChangedLayerIndex(item) {
  const hiddenStateIndex =
    item && typeof item === "object"
      ? parseHiddenStateIndex(
          item.layer_index ??
            item.layer ??
            item.layer_id ??
            item.index
        )
      : parseHiddenStateIndex(item);

  // Hidden state 0 is the embedding output, which is not a transformer block.
  if (hiddenStateIndex === null || hiddenStateIndex < 1) {
    return null;
  }

  return hiddenStateIndex - 1;
}


export function getChangedBlockIndices(rawChangedLayers, layerCount) {
  return [
    ...new Set(
      (rawChangedLayers ?? [])
        .map(getChangedLayerIndex)
        .filter(
          (layer) =>
            Number.isInteger(layer) &&
            layer >= 0 &&
            layer < layerCount
        )
    ),
  ];
}
