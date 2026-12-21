# Contributing to ModelAudit

ModelAudit is a small research prototype. Bug reports, fixes and small improvements are welcome.

## Before you start

- Open an issue first for anything larger than a small fix, so the approach can be agreed before you write code.
- Follow the setup steps in the [README](README.md). You need Python 3.11+ and Node.js 20.19+ or 22.12+.
- Never commit model weights, `.env` files or audit outputs. `.gitignore` already excludes `models/`, `*.safetensors` (except the tiny files in `tests/fixtures/`) and `reports/audit_runs/`.

## Making a change

1. Create a branch from `master`.
2. Keep each change focused on one thing.
3. Add or update tests:
   - Backend: `tests/` (pytest). Tests must not load the real models. Use the tiny checkpoints in `tests/fixtures/`, and call `pytest.importorskip("torch")` in any test that needs torch.
   - Frontend: put logic that can be tested in `frontend/src/utils/` with a `*.test.js` file next to it, and add the file to the `test` script in `frontend/package.json`.
4. Run the same checks CI runs:

   ```powershell
   python -m pytest
   cd frontend
   npm run lint
   npm test
   npm run build
   ```

5. Add a line under **Unreleased** in [CHANGELOG.md](CHANGELOG.md) if users would notice the change.
6. Open a pull request against `master` and describe what changed and how you tested it.

## Continuous integration

`.github/workflows/ci.yml` runs on every push and pull request:

- **Python tests** on Python 3.11 with the light dependencies only. torch and transformers are not installed, so the 3 torch-only tests are skipped and `tests/conftest.py` stands in for the model stages.
- **Frontend** on Node.js 22: `npm ci`, `npm run lint`, `npm test` and `npm run build`.

A pull request should be green before it is merged.

## Reporting a security problem

ModelAudit is meant to look at untrusted models, so please report a way to make it load pickle files or run code from a model folder privately to the maintainer instead of in a public issue.
