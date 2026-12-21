import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  CircleX,
  CheckCircle2,
  Circle,
  Database,
  ExternalLink,
  FileSearch,
  Fingerprint,
  FlaskConical,
  FolderOpen,
  Layers3,
  LoaderCircle,
  LockKeyhole,
  Network,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";

import {
  createAudit,
  getAudit,
  getAuditHtmlReportUrl,
  recoverAudit,
  validateAudit,
} from "../services/api";

import {
  ACTIVE_AUDIT_STORAGE_KEY,
  POLL_INTERVAL_MS,
  RUN_STAGES,
  buildAuditPayload,
  describeStages,
  isTerminalStatus,
} from "../utils/auditRun";

// Polling stops after this many failed status requests in a row.
const MAX_POLL_FAILURES = 5;

function readStoredAuditId() {
  try {
    return window.localStorage.getItem(ACTIVE_AUDIT_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function storeAuditId(auditId) {
  try {
    if (auditId) {
      window.localStorage.setItem(ACTIVE_AUDIT_STORAGE_KEY, auditId);
    } else {
      window.localStorage.removeItem(ACTIVE_AUDIT_STORAGE_KEY);
    }
  } catch {
    // Storage can be unavailable (private mode); polling still works.
  }
}

const initialModules = [
  {
    id: "integrity",
    name: "Integrity Analysis",
    description: "Tensor compatibility, missing weights and structural differences.",
    icon: Fingerprint,
    recommended: true,
    required: true,
  },
  {
    id: "static",
    name: "Static Weight Analysis",
    description: "Parameter deltas, weight distributions and anomalous tensors.",
    icon: Layers3,
    recommended: true,
  },
  {
    id: "activation",
    name: "Activation Analysis",
    description: "Internal representation drift across selected prompts and layers.",
    icon: Network,
    recommended: true,
  },
  {
    id: "behavioral",
    name: "Behavioral Analysis",
    description: "Output consistency, semantic differences and refusal behavior.",
    icon: FileSearch,
    recommended: true,
  },
  {
    id: "triggers",
    name: "Trigger Analysis",
    description: "Harmless canary probes for potential trigger-associated behavior.",
    icon: ShieldAlert,
    recommended: true,
  },
];

const steps = [
  { id: 1, label: "Checkpoints" },
  { id: 2, label: "Configuration" },
  { id: 3, label: "Analysis" },
  { id: 4, label: "Review" },
];

function StepIndicator({ currentStep, onStepClick }) {
  return (
    <div className="new-audit-steps">
      {steps.map((step, index) => {
        const completed = currentStep > step.id;
        const active = currentStep === step.id;

        return (
          <div className="new-audit-step-wrapper" key={step.id}>
            <button
              className={`new-audit-step ${
                active ? "active" : ""
              } ${completed ? "completed" : ""}`}
              onClick={() => {
                if (step.id < currentStep) onStepClick(step.id);
              }}
              disabled={step.id >= currentStep}
              type="button"
            >
              <span className="new-audit-step-number">
                {completed ? <Check size={14} /> : step.id}
              </span>

              <span>{step.label}</span>
            </button>

            {index !== steps.length - 1 && (
              <div
                className={`new-audit-step-line ${
                  completed ? "completed" : ""
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function CheckpointCard({
  title,
  subtitle,
  value,
  onChange,
  placeholder,
  icon: Icon,
}) {
  return (
    <div className="new-audit-checkpoint">
      <div className="new-audit-checkpoint-header">
        <div className="new-audit-checkpoint-icon">
          <Icon size={21} />
        </div>

        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
      </div>

      <label className="new-audit-input-label">
        LOCAL CHECKPOINT PATH
      </label>

      <div className="new-audit-path-input">
        <FolderOpen size={17} />

        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          spellCheck="false"
        />
      </div>

      <div className="new-audit-path-hint">
        <LockKeyhole size={13} />
        <span>
          Path on the machine running the ModelAudit API. It is
          checked by the backend when you continue.
        </span>
      </div>
    </div>
  );
}

function ConfigurationOption({
  title,
  description,
  value,
  onChange,
  lockedNote,
}) {
  return (
    <label
      className={`new-audit-option ${lockedNote ? "locked" : ""}`}
    >
      <div>
        <strong>{title}</strong>
        <p>{description}</p>
        {lockedNote && (
          <p className="new-audit-option-note">{lockedNote}</p>
        )}
      </div>

      <input
        type="checkbox"
        checked={value}
        disabled={Boolean(lockedNote)}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

const STAGE_STATE_LABELS = {
  done: "DONE",
  active: "RUNNING",
  pending: "PENDING",
  skipped: "SKIPPED",
  failed: "FAILED",
};

function AuditRunPanel({
  audit,
  pollError,
  pollStopped,
  onResumePolling,
  onRecover,
  recovering,
  onStartNew,
}) {
  const status = String(audit?.status || "QUEUED").toUpperCase();
  const progress = Math.max(0, Math.min(100, Number(audit?.progress) || 0));
  const stages = describeStages(audit);
  const completed = status === "COMPLETED";
  const failed = status === "FAILED";
  const htmlEnabled = audit?.configuration?.generate_html !== false;

  return (
    <div className="new-audit-panel">
      <div className="new-audit-panel-heading">
        <span className="new-audit-eyebrow">
          AUDIT EXECUTION · {status}
        </span>

        <h2>
          {completed
            ? "Audit complete."
            : failed
              ? "Audit failed."
              : "Audit in progress."}
        </h2>

        <p>
          {audit?.audit_name || "ModelAudit Assessment"}
          {audit?.audit_id && (
            <>
              {" "}
              <span className="new-audit-run-id">· {audit.audit_id}</span>
            </>
          )}
        </p>
      </div>

      <div className="new-audit-run-progress" aria-label="Audit progress">
        <div className="new-audit-run-progress-header">
          <span>{audit?.message || "Waiting for the audit to start."}</span>
          <strong>{progress}%</strong>
        </div>

        <div
          className={`new-audit-run-bar ${failed ? "failed" : ""}`}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <div style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="new-audit-run-stages">
        {stages.map((stage) => (
          <div
            className={`new-audit-run-stage ${stage.state}`}
            key={stage.key}
          >
            <span className="new-audit-run-stage-icon">
              {stage.state === "done" && <CheckCircle2 size={16} />}
              {stage.state === "active" && (
                <LoaderCircle size={16} className="new-audit-spin" />
              )}
              {stage.state === "failed" && <CircleX size={16} />}
              {(stage.state === "pending" || stage.state === "skipped") && (
                <Circle size={16} />
              )}
            </span>

            <span className="new-audit-run-stage-label">{stage.label}</span>

            <span className="new-audit-run-stage-state">
              {STAGE_STATE_LABELS[stage.state]}
            </span>
          </div>
        ))}
      </div>

      {failed && (
        <div className="new-audit-error">
          <CircleAlert size={16} />
          <span>
            {audit?.error || audit?.message || "The audit failed."}
          </span>
        </div>
      )}

      {pollError && (
        <div className="new-audit-error">
          <CircleAlert size={16} />
          <span>
            {pollStopped
              ? `Stopped checking audit status: ${pollError}`
              : `Could not refresh audit status, retrying: ${pollError}`}
          </span>
          {pollStopped && (
            <button type="button" onClick={onResumePolling}>
              Retry
            </button>
          )}
        </div>
      )}

      {completed && (
        <div className="new-audit-run-result">
          <div className="new-audit-review-heading">
            <ShieldCheck size={19} />
            <span>RESULT</span>
          </div>

          {audit?.result?.overall_score !== undefined && (
            <p>
              Overall risk score{" "}
              <strong>{audit.result.overall_score}</strong>
              {audit.result.classification && (
                <> · {audit.result.classification}</>
              )}
            </p>
          )}

          <div className="new-audit-run-links">
            {htmlEnabled && (
              <a
                className="new-audit-next-button"
                href={getAuditHtmlReportUrl(audit.audit_id)}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink size={16} />
                Open HTML report
              </a>
            )}

            <Link className="new-audit-back-button" to="/reports">
              Go to Reports
            </Link>
          </div>
        </div>
      )}

      <div className="new-audit-navigation">
        <button
          className="new-audit-back-button"
          type="button"
          onClick={onStartNew}
        >
          <ArrowLeft size={16} />
          {isTerminalStatus(status) ? "Start a new audit" : "Leave this audit"}
        </button>

        {failed && audit?.recoverable && (
          <button
            className="new-audit-next-button"
            type="button"
            onClick={onRecover}
            disabled={recovering}
          >
            <RotateCcw size={16} />
            {recovering ? "Recovering…" : "Recover from saved reports"}
          </button>
        )}
      </div>
    </div>
  );
}

export default function NewAudit() {
  const [currentStep, setCurrentStep] = useState(1);

  const [basePath, setBasePath] = useState("");
  const [candidatePath, setCandidatePath] = useState("");

  const [modules, setModules] = useState(
    initialModules.map((module) => ({
      ...module,
      enabled: true,
    }))
  );

  const [configuration, setConfiguration] = useState({
    generateHtml: true,
    generateJson: true,
    includeExplainability: true,
    runSupplementaryExperiments: false,
  });

  const [auditName, setAuditName] = useState("");
  const [error, setError] = useState("");

  const [validating, setValidating] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [auditId, setAuditId] = useState(readStoredAuditId);
  const [audit, setAudit] = useState(null);
  const [pollError, setPollError] = useState("");
  const [pollStopped, setPollStopped] = useState(false);
  const [pollAttempt, setPollAttempt] = useState(0);
  const [recovering, setRecovering] = useState(false);
  const failuresRef = useRef(0);

  // Follow the audit until it completes or fails.
  useEffect(() => {
    if (!auditId) return undefined;

    let cancelled = false;
    let timer;

    const poll = async () => {
      try {
        const latest = await getAudit(auditId);
        if (cancelled) return;

        failuresRef.current = 0;
        setAudit(latest);
        setPollError("");

        if (!isTerminalStatus(latest.status)) {
          timer = setTimeout(poll, POLL_INTERVAL_MS);
        }
      } catch (requestError) {
        if (cancelled) return;

        failuresRef.current += 1;
        setPollError(requestError.message);

        if (failuresRef.current >= MAX_POLL_FAILURES) {
          setPollStopped(true);
        } else {
          timer = setTimeout(poll, POLL_INTERVAL_MS);
        }
      }
    };

    failuresRef.current = 0;
    setPollStopped(false);
    poll();

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [auditId, pollAttempt]);

  const selectedModules = modules.filter((module) => module.enabled);

  const updateModule = (id, enabled) => {
    setModules((previous) =>
      previous.map((module) =>
        module.id === id ? { ...module, enabled } : module
      )
    );
  };

  const updateConfiguration = (key, value) => {
    setConfiguration((previous) => ({
      ...previous,
      [key]: value,
    }));
  };

  const validateStep = async () => {
    setError("");

    if (currentStep === 1) {
      if (!basePath.trim() || !candidatePath.trim()) {
        setError("Enter both the base and candidate checkpoint paths.");
        return false;
      }

      if (basePath.trim() === candidatePath.trim()) {
        setError(
          "Base and candidate paths are identical. Select two distinct checkpoint paths."
        );
        return false;
      }

      // Ask the backend whether both paths hold usable checkpoints.
      setValidating(true);

      try {
        await validateAudit({
          base_path: basePath.trim(),
          candidate_path: candidatePath.trim(),
        });
      } catch (requestError) {
        setError(requestError.message);
        return false;
      } finally {
        setValidating(false);
      }
    }

    if (currentStep === 2 && !auditName.trim()) {
      setError("Enter a name for this assessment.");
      return false;
    }

    if (currentStep === 3 && selectedModules.length === 0) {
      setError("Select at least one analysis module.");
      return false;
    }

    return true;
  };

  const nextStep = async () => {
    if (!(await validateStep())) return;

    setCurrentStep((previous) => Math.min(previous + 1, 4));
    setError("");
  };

  const previousStep = () => {
    setCurrentStep((previous) => Math.max(previous - 1, 1));
    setError("");
  };

  const handleStartAudit = async () => {
    setError("");
    setSubmitting(true);

    try {
      const response = await createAudit(
        buildAuditPayload({
          auditName,
          basePath,
          candidatePath,
          modules,
          configuration,
        })
      );

      const created = response.audit;
      setAudit(created);
      setPollError("");
      storeAuditId(created.audit_id);
      setAuditId(created.audit_id);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecover = async () => {
    setRecovering(true);

    try {
      await recoverAudit(auditId);
      setPollAttempt((previous) => previous + 1);
    } catch (requestError) {
      setPollError(requestError.message);
    } finally {
      setRecovering(false);
    }
  };

  const handleStartNew = () => {
    storeAuditId("");
    setAuditId("");
    setAudit(null);
    setPollError("");
    setPollStopped(false);
    setCurrentStep(1);
    setError("");
  };

  const runStatus = auditId
    ? String(audit?.status || "QUEUED").toUpperCase()
    : "";
  const runStages = auditId ? describeStages(audit) : null;

  return (
    <main className="new-audit-page">

      {/* HEADER */}

      <header className="new-audit-header">
        <div className="new-audit-breadcrumb">
          MODEL AUDIT <span>/</span> ASSESSMENT INITIALIZATION
        </div>

        <div className="new-audit-heading">
          <div>
            <span className="new-audit-eyebrow">
              NEW ASSESSMENT · WORKSPACE
            </span>

            <h1>Initialize an audit.</h1>

            <p>
              Define your checkpoints, configure inspection modules,
              and prepare a reproducible model assessment.
            </p>
          </div>

          <div className="new-audit-header-mark">
            <FlaskConical size={27} strokeWidth={1.3} />
            <span>LOCAL RESEARCH ENVIRONMENT</span>
          </div>
        </div>
      </header>

      {/* PROGRESS */}

      {!auditId && (
        <section className="new-audit-progress">
          <StepIndicator
            currentStep={currentStep}
            onStepClick={setCurrentStep}
          />

          <div className="new-audit-progress-count">
            STEP {String(currentStep).padStart(2, "0")} / 04
          </div>
        </section>
      )}

      {/* MAIN WORKSPACE */}

      <div className="new-audit-workspace">

        <section className="new-audit-main">

          {auditId ? (
            <AuditRunPanel
              audit={audit}
              pollError={pollError}
              pollStopped={pollStopped}
              onResumePolling={() =>
                setPollAttempt((previous) => previous + 1)
              }
              onRecover={handleRecover}
              recovering={recovering}
              onStartNew={handleStartNew}
            />
          ) : (
          <>

          {/* STEP 1 */}

          {currentStep === 1 && (
            <div className="new-audit-panel">
              <div className="new-audit-panel-heading">
                <span className="new-audit-eyebrow">
                  STEP 01 · MODEL INPUTS
                </span>

                <h2>Which models are we inspecting?</h2>

                <p>
                  Select the original base checkpoint and the candidate
                  checkpoint that will be evaluated against it.
                </p>
              </div>

              <div className="new-audit-checkpoint-grid">
                <CheckpointCard
                  title="Base checkpoint"
                  subtitle="The trusted reference model"
                  icon={Database}
                  value={basePath}
                  onChange={setBasePath}
                  placeholder="models/base"
                />

                <CheckpointCard
                  title="Candidate checkpoint"
                  subtitle="The model under inspection"
                  icon={ShieldCheck}
                  value={candidatePath}
                  onChange={setCandidatePath}
                  placeholder="models/candidate"
                />
              </div>

              <div className="new-audit-information">
                <div>
                  <Sparkles size={19} />
                </div>

                <p>
                  <strong>Checkpoint comparison</strong>
                  <br />
                  ModelAudit compares the candidate against the base
                  checkpoint. The two paths must identify distinct
                  model locations.
                </p>
              </div>
            </div>
          )}

          {/* STEP 2 */}

          {currentStep === 2 && (
            <div className="new-audit-panel">
              <div className="new-audit-panel-heading">
                <span className="new-audit-eyebrow">
                  STEP 02 · ASSESSMENT SETTINGS
                </span>

                <h2>Define the assessment.</h2>

                <p>
                  Give this evaluation an identifiable name and
                  configure how its results should be recorded.
                </p>
              </div>

              <div className="new-audit-field">
                <label>ASSESSMENT NAME</label>

                <input
                  value={auditName}
                  onChange={(event) => setAuditName(event.target.value)}
                  placeholder="e.g. Qwen Candidate Security Assessment"
                />

                <span>
                  Use a descriptive name that identifies the model
                  comparison.
                </span>
              </div>

              <div className="new-audit-settings">
                <div className="new-audit-settings-heading">
                  <SlidersHorizontal size={18} />
                  <h3>Reporting preferences</h3>
                </div>

                <ConfigurationOption
                  title="JSON report"
                  description="Generate machine-readable assessment results."
                  value={configuration.generateJson}
                  onChange={(value) =>
                    updateConfiguration("generateJson", value)
                  }
                  lockedNote="Always on: the reporting pipeline needs it."
                />

                <ConfigurationOption
                  title="HTML report"
                  description="Generate a formatted human-readable report."
                  value={configuration.generateHtml}
                  onChange={(value) =>
                    updateConfiguration("generateHtml", value)
                  }
                />

                <ConfigurationOption
                  title="Explainability report"
                  description="Include component-level explanations and evidence interpretation."
                  value={configuration.includeExplainability}
                  onChange={(value) =>
                    updateConfiguration("includeExplainability", value)
                  }
                  lockedNote="Always on: the final report depends on it."
                />

                <ConfigurationOption
                  title="Supplementary experiments"
                  description="Include controlled localization and mitigation experiments where supported."
                  value={configuration.runSupplementaryExperiments}
                  onChange={(value) =>
                    updateConfiguration(
                      "runSupplementaryExperiments",
                      value
                    )
                  }
                  lockedNote="Not supported by the audit pipeline yet."
                />
              </div>
            </div>
          )}

          {/* STEP 3 */}

          {currentStep === 3 && (
            <div className="new-audit-panel">
              <div className="new-audit-panel-heading">
                <span className="new-audit-eyebrow">
                  STEP 03 · INSPECTION PIPELINE
                </span>

                <h2>Choose your analysis modules.</h2>

                <p>
                  Configure which inspection components should be
                  included in this assessment.
                </p>
              </div>

              <div className="new-audit-module-toolbar">
                <span>
                  {selectedModules.length} OF {modules.length} MODULES SELECTED
                </span>

                <button
                  type="button"
                  onClick={() =>
                    setModules((previous) =>
                      previous.map((module) => ({
                        ...module,
                        enabled: true,
                      }))
                    )
                  }
                >
                  Select all
                </button>
              </div>

              <div className="new-audit-modules">
                {modules.map((module) => {
                  const Icon = module.icon;

                  return (
                    <button
                      type="button"
                      key={module.id}
                      className={`new-audit-module ${
                        module.enabled ? "selected" : ""
                      }`}
                      onClick={() => {
                        if (!module.required) {
                          updateModule(module.id, !module.enabled);
                        }
                      }}
                      aria-disabled={module.required || undefined}
                      title={
                        module.required
                          ? "Always included: the audit needs it."
                          : undefined
                      }
                    >
                      <div className="new-audit-module-icon">
                        <Icon size={20} strokeWidth={1.6} />
                      </div>

                      <div className="new-audit-module-content">
                        <div className="new-audit-module-title">
                          <h3>{module.name}</h3>

                          {module.required ? (
                            <span>ALWAYS ON</span>
                          ) : (
                            module.recommended && <span>CORE MODULE</span>
                          )}
                        </div>

                        <p>{module.description}</p>
                      </div>

                      <div className="new-audit-module-check">
                        {module.enabled ? (
                          <CheckCircle2 size={20} />
                        ) : (
                          <Circle size={20} />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="new-audit-information">
                <div>
                  <ShieldAlert size={19} />
                </div>

                <p>
                  <strong>Research note</strong>
                  <br />
                  Trigger probes and behavioral checks provide limited
                  evidence. Their results must not be interpreted as
                  proof that a model is safe.
                </p>
              </div>
            </div>
          )}

          {/* STEP 4 */}

          {currentStep === 4 && (
            <div className="new-audit-panel">
              <div className="new-audit-panel-heading">
                <span className="new-audit-eyebrow">
                  STEP 04 · FINAL REVIEW
                </span>

                <h2>Ready for inspection?</h2>

                <p>
                  Review the assessment configuration before handing it
                  over to the ModelAudit execution engine.
                </p>
              </div>

              <div className="new-audit-review-card">
                <div className="new-audit-review-heading">
                  <FileSearch size={19} />
                  <span>ASSESSMENT IDENTITY</span>
                </div>

                <h3>{auditName}</h3>

                <div className="new-audit-review-paths">
                  <div>
                    <span>BASE CHECKPOINT</span>
                    <strong>{basePath}</strong>
                  </div>

                  <div>
                    <span>CANDIDATE CHECKPOINT</span>
                    <strong>{candidatePath}</strong>
                  </div>
                </div>
              </div>

              <div className="new-audit-review-card">
                <div className="new-audit-review-heading">
                  <Layers3 size={19} />
                  <span>SELECTED ANALYSIS MODULES</span>
                </div>

                <div className="new-audit-review-modules">
                  {selectedModules.map((module) => (
                    <div key={module.id}>
                      <CheckCircle2 size={15} />
                      {module.name}
                    </div>
                  ))}
                </div>
              </div>

              <div className="new-audit-review-card">
                <div className="new-audit-review-heading">
                  <SlidersHorizontal size={19} />
                  <span>OUTPUT CONFIGURATION</span>
                </div>

                <div className="new-audit-review-modules">
                  {Object.entries(configuration)
                    .filter(([, enabled]) => enabled)
                    .map(([key]) => (
                      <div key={key}>
                        <CheckCircle2 size={15} />
                        {key
                          .replace(/([A-Z])/g, " $1")
                          .replace(/^./, (character) =>
                            character.toUpperCase()
                          )}
                      </div>
                    ))}
                </div>
              </div>

              <div className="new-audit-execution-notice">
                <LockKeyhole size={20} />

                <div>
                  <strong>Runs on the local ModelAudit API</strong>

                  <p>
                    Starting the audit loads both checkpoints on the
                    machine running the API. Only one audit can run at
                    a time, and a full run can take a long time.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ERROR / STATUS */}

          {error && (
            <div className="new-audit-error">
              <Circle size={16} />
              {error}
              <button
                type="button"
                onClick={() => setError("")}
                aria-label="Dismiss message"
              >
                <X size={15} />
              </button>
            </div>
          )}

          {/* NAVIGATION */}

          <div className="new-audit-navigation">
            <button
              className="new-audit-back-button"
              type="button"
              onClick={previousStep}
              disabled={currentStep === 1}
            >
              <ArrowLeft size={16} />
              Back
            </button>

            {currentStep < 4 ? (
              <button
                className="new-audit-next-button"
                type="button"
                onClick={nextStep}
                disabled={validating}
              >
                {validating ? "Checking paths…" : "Continue"}
                {validating ? (
                  <LoaderCircle size={16} className="new-audit-spin" />
                ) : (
                  <ArrowRight size={16} />
                )}
              </button>
            ) : (
              <button
                className="new-audit-next-button"
                type="button"
                onClick={handleStartAudit}
                disabled={submitting}
              >
                {submitting ? (
                  <LoaderCircle size={16} className="new-audit-spin" />
                ) : (
                  <Play size={16} />
                )}
                {submitting ? "Starting…" : "Start audit"}
              </button>
            )}
          </div>
          </>
          )}
        </section>

        {/* RIGHT SIDEBAR */}

        <aside className="new-audit-sidebar">

          <div className="new-audit-sidebar-card">
            <span className="new-audit-eyebrow">
              WORKSPACE STATUS
            </span>

            <div className="new-audit-status">
              <span className="new-audit-status-dot" />
              {auditId ? `AUDIT ${runStatus}` : "CONFIGURATION MODE"}
            </div>

            <p>
              {auditId
                ? "The API is running this audit in the background. You can leave this page and come back; progress is restored."
                : "The assessment is being configured. No model weights are loaded or modified until you start the audit."}
            </p>
          </div>

          <div className="new-audit-sidebar-card">
            <span className="new-audit-eyebrow">
              PIPELINE OVERVIEW
            </span>

            <div className="new-audit-pipeline">
              {(runStages || RUN_STAGES).map((item, index) => (
                <div
                  className={`new-audit-pipeline-item ${item.state || ""}`}
                  key={item.key}
                >
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <div className="new-audit-pipeline-line" />
                  <p>{item.label}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="new-audit-sidebar-note">
            <ShieldCheck size={19} />

            <div>
              <strong>Evidence-first assessment</strong>

              <p>
                ModelAudit reports observed evidence, not absolute
                guarantees of model safety.
              </p>
            </div>
          </div>

        </aside>
      </div>
    </main>
  );
}