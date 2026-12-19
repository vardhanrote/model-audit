import { useState } from "react";

import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Circle,
  Database,
  FileSearch,
  Fingerprint,
  FlaskConical,
  FolderOpen,
  Layers3,
  LockKeyhole,
  Network,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";

const initialModules = [
  {
    id: "integrity",
    name: "Integrity Analysis",
    description: "Tensor compatibility, missing weights and structural differences.",
    icon: Fingerprint,
    recommended: true,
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
          Local filesystem path. Backend validation will be performed
          when the audit API is connected.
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
}) {
  return (
    <label className="new-audit-option">
      <div>
        <strong>{title}</strong>
        <p>{description}</p>
      </div>

      <input
        type="checkbox"
        checked={value}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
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

  const validateStep = () => {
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

  const nextStep = () => {
    if (!validateStep()) return;

    setCurrentStep((previous) => Math.min(previous + 1, 4));
    setError("");
  };

  const previousStep = () => {
    setCurrentStep((previous) => Math.max(previous - 1, 1));
    setError("");
  };

  const handleConfigurationReady = () => {
    setError(
      "Configuration saved in this interface only. Audit execution will be enabled after backend integration."
    );
  };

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

      <section className="new-audit-progress">
        <StepIndicator
          currentStep={currentStep}
          onStepClick={setCurrentStep}
        />

        <div className="new-audit-progress-count">
          STEP {String(currentStep).padStart(2, "0")} / 04
        </div>
      </section>

      {/* MAIN WORKSPACE */}

      <div className="new-audit-workspace">

        <section className="new-audit-main">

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
                      onClick={() =>
                        updateModule(module.id, !module.enabled)
                      }
                    >
                      <div className="new-audit-module-icon">
                        <Icon size={20} strokeWidth={1.6} />
                      </div>

                      <div className="new-audit-module-content">
                        <div className="new-audit-module-title">
                          <h3>{module.name}</h3>

                          {module.recommended && (
                            <span>CORE MODULE</span>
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
                  <strong>Execution engine not connected yet</strong>

                  <p>
                    Your configuration can be reviewed here. Actual
                    checkpoint validation and audit execution will
                    become available after FastAPI integration.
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
              >
                Continue
                <ArrowRight size={16} />
              </button>
            ) : (
              <button
                className="new-audit-next-button"
                type="button"
                onClick={handleConfigurationReady}
              >
                <LockKeyhole size={16} />
                Execution pending
              </button>
            )}
          </div>
        </section>

        {/* RIGHT SIDEBAR */}

        <aside className="new-audit-sidebar">

          <div className="new-audit-sidebar-card">
            <span className="new-audit-eyebrow">
              WORKSPACE STATUS
            </span>

            <div className="new-audit-status">
              <span className="new-audit-status-dot" />
              CONFIGURATION MODE
            </div>

            <p>
              The assessment is being configured locally. No model
              weights are loaded or modified by this interface.
            </p>
          </div>

          <div className="new-audit-sidebar-card">
            <span className="new-audit-eyebrow">
              PIPELINE OVERVIEW
            </span>

            <div className="new-audit-pipeline">
              {[
                "Checkpoint ingestion",
                "Structural inspection",
                "Weight comparison",
                "Activation analysis",
                "Behavioral evaluation",
                "Trigger probing",
                "Risk assessment",
                "Report generation",
              ].map((item, index) => (
                <div className="new-audit-pipeline-item" key={item}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <div className="new-audit-pipeline-line" />
                  <p>{item}</p>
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