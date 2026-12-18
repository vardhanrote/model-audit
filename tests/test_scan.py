from pathlib import Path
from modelaudit.ingest.scan import inspect_files

def test_scan_detects_safetensors_and_pickle(tmp_path: Path):
    (tmp_path / "model.safetensors").write_bytes(b"")
    (tmp_path / "pytorch_model.bin").write_bytes(b"")
    result = inspect_files(tmp_path)
    assert result["has_safetensors"] is True
    assert result["has_pickle_weights"] is True
