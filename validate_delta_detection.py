import torch
from safetensors.torch import save_file
from safetensors import safe_open
from pathlib import Path

from modelaudit.static.delta import calculate_tensor_delta

TEST_DIR = Path("tests/fixtures/delta_validation")
TEST_DIR.mkdir(parents=True, exist_ok=True)

BASE_FILE = TEST_DIR / "base.safetensors"
CANDIDATE_FILE = TEST_DIR / "candidate.safetensors"

# A small, controlled base tensor.
base_tensor = torch.tensor(
    [
        [1.0, 2.0, 3.0],
        [4.0, 5.0, 6.0],
        [7.0, 8.0, 9.0],
    ],
    dtype=torch.float32,
)

# Candidate contains a deliberate modification.
candidate_tensor = base_tensor.clone()
candidate_tensor[1, 1] = 15.0
candidate_tensor[2, 0] = -3.0

# Save both tensors in safetensors format.
save_file({"test.weight": base_tensor}, str(BASE_FILE))
save_file({"test.weight": candidate_tensor}, str(CANDIDATE_FILE))

# Reload them using the same framework used by ModelAudit.
with safe_open(str(BASE_FILE), framework="pt", device="cpu") as base_file:
    loaded_base = base_file.get_tensor("test.weight")

with safe_open(str(CANDIDATE_FILE), framework="pt", device="cpu") as candidate_file:
    loaded_candidate = candidate_file.get_tensor("test.weight")

# Calculate the differences.
result = calculate_tensor_delta(
    loaded_base,
    loaded_candidate,
    loaded_base.shape
)

print("\nCONTROLLED-CHANGE VALIDATION")
print("=" * 45)
print("Base tensor:")
print(loaded_base)

print("\nCandidate tensor:")
print(loaded_candidate)

print("\nCalculated delta metrics:")
print(result)

print("\nExpected:")
print("- Two tensor elements were deliberately modified.")
print("- Relative Frobenius change should be greater than zero.")
print("- The comparison should not produce NaN or infinity.")