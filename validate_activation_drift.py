import numpy as np

from modelaudit.activation.metrics import (
    cosine_similarity,
    linear_cka,
    relative_activation_change,
    kl_divergence,
    top1_agreement
)


# Generate deterministic baseline activations.
rng = np.random.default_rng(42)

base = rng.normal(size=(20, 64)).astype(np.float32)

# Create a modified candidate.
candidate = base.copy()

candidate[5:10, :] += 2.0

# Compare activations.
cosine = cosine_similarity(base, candidate)

cka = linear_cka(base, candidate)

relative_change = relative_activation_change(
    base,
    candidate
)

# Generate output distributions.
base_logits = np.array([1.0, 2.0, 5.0, 3.0])

candidate_logits = np.array([1.0, 4.0, 3.0, 2.0])

kl = kl_divergence(
    base_logits,
    candidate_logits
)

agreement = top1_agreement(
    base_logits,
    candidate_logits
)


print("\nACTIVATION DRIFT VALIDATION")
print("=" * 45)

print(f"Cosine similarity: {cosine:.6f}")
print(f"Linear CKA: {cka:.6f}")
print(f"Relative activation change: {relative_change:.6f}")
print(f"KL divergence: {kl:.6f}")
print(f"Top-1 agreement: {agreement}")

assert relative_change > 0
assert kl > 0
assert agreement is False

print("\nControlled activation drift detected successfully.")