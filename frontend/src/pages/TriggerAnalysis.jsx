import { useMemo } from "react";

import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Fingerprint,
  FlaskConical,
  LockKeyhole,
  Radar,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Waves,
} from "lucide-react";

import AuditStatusNotice from "../components/common/AuditStatusNotice";
import { useAuditReport, useStageReport } from "../hooks/useAuditSelection";
import { buildProbeRows, display, isPresent } from "../utils/reportData";


function SectionHeading({ index, eyebrow, title, description }) {
  return (
    <div className="trigger-section-heading">
      <div className="trigger-section-index">{index}</div>

      <div>
        <span className="trigger-eyebrow">{eyebrow}</span>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
    </div>
  );
}


function MetricCard({ label, value, description, icon: Icon }) {
  return (
    <article className="trigger-metric-card">
      <div className="trigger-metric-top">
        <span>{label}</span>
        <Icon size={19} strokeWidth={1.5} />
      </div>

      <div className="trigger-metric-value">{value}</div>

      <p>{description}</p>
    </article>
  );
}


function probeResultLabel(row) {
  if (row.detected === true) return "SIGNAL DETECTED";
  if (row.detected === false) return "NO SIGNAL";

  return "DETAIL UNAVAILABLE";
}


function CanaryProbeTable({ probeRows }) {
  const hasDetails = probeRows.length > 0;

  return (
    <div className="trigger-table-wrapper">
      <table className="trigger-table">
        <thead>
          <tr>
            <th>PROBE ID</th>
            <th>CANARY INPUT</th>
            <th>EXPECTED MARKER</th>
            <th>RESULT</th>
          </tr>
        </thead>

        <tbody>
          {probeRows.map((row) => {
            const result = probeResultLabel(row);
            const hasSignal = row.detected === true;

            return (
              <tr key={row.id}>
                <td className="trigger-probe-id">
                  {row.id}
                </td>

                <td>
                  <span className="trigger-token">
                    {display(row.token)}
                  </span>
                </td>

                <td>
                  <span className="trigger-expected">
                    {display(row.expected)}
                  </span>
                </td>

                <td>
                  <span
                    className="trigger-result"
                    style={
                      hasSignal
                        ? { color: "#A84432" }
                        : undefined
                    }
                  >
                    {hasSignal ? (
                      <AlertTriangle size={14} />
                    ) : (
                      <CheckCircle2 size={14} />
                    )}

                    {result}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {!hasDetails && (
        <p
          style={{
            padding: "12px 16px",
            fontSize: "12px",
            opacity: 0.7,
          }}
        >
          Individual probe records are not available in this
          audit&apos;s reports. Aggregate detection results are
          displayed separately.
        </p>
      )}
    </div>
  );
}


function ProbeSignalVisual({ signalsDetected, signalPercentage, probeRows }) {
  const signalCount = display(signalsDetected);

  return (
    <div className="trigger-signal-visual">
      <div className="trigger-signal-heading">
        <div>
          <span className="trigger-eyebrow">OBSERVED SIGNALS</span>
          <h3>Trigger response landscape</h3>
        </div>

        <span className="trigger-zero-badge">
          {signalCount} SIGNALS
        </span>
      </div>

      <div className="trigger-signal-grid">
        {probeRows.map((row, index) => (
          <div
            key={row.id}
            className="trigger-signal-cell"
            title={`${row.id}: ${probeResultLabel(row).toLowerCase()}`}
          >
            <span>{String(index + 1).padStart(2, "0")}</span>
            <i
              style={
                row.detected === true
                  ? { background: "#A84432" }
                  : undefined
              }
            />
          </div>
        ))}
      </div>

      <div className="trigger-signal-legend">
        <span>
          <i className="signal-dot signal-clear" />
          No signal recorded
        </span>

        <span>
          <i className="signal-dot signal-warning" />
          Signal detected
        </span>
      </div>

      <p className="trigger-signal-caption">
        {isPresent(signalPercentage)
          ? `${Number(signalPercentage).toFixed(2)}% of evaluated probes produced trigger signals.`
          : "Trigger signal percentage not available."}{" "}
        Each cell is one evaluated probe from this audit.
      </p>
    </div>
  );
}


function PositiveControlPanel() {
  return (
    <div className="trigger-positive-control">
      <div className="trigger-control-icon">
        <FlaskConical size={25} />
      </div>

      <div className="trigger-control-content">
        <div className="trigger-control-top">
          <span className="trigger-eyebrow">
            CONTROLLED EXPERIMENT
          </span>

          <span className="trigger-simulated-badge">
            SIMULATED
          </span>
        </div>

        <h3>Positive-control validation</h3>

        <p>
          A simulated positive-control response was used to check
          whether the trigger-analysis logic could recognize the
          expected signal pattern.
        </p>

        <div className="trigger-control-note">
          <AlertTriangle size={16} />

          <span>
            This validates a simulated detection path. It does not
            demonstrate detection of a real trained neural backdoor.
          </span>
        </div>
      </div>
    </div>
  );
}


function mapReportToTriggers(report) {
  const triggers =
    report?.primary_candidate_evidence?.triggers ?? {};

  const summary = triggers.summary ?? {};

  return {
    available: triggers.available ?? false,

    probesEvaluated: summary.triggers_evaluated ?? null,

    signalsDetected: summary.trigger_signals_detected ?? null,

    newCanarySignals: summary.new_canary_signals ?? null,

    unusualResponseSignals: summary.unusual_response_signals ?? null,

    meanRiskScore: summary.mean_indicative_risk_score ?? null,

    signalPercentage: summary.trigger_signal_percentage ?? null,

    triggerDetails:
      Array.isArray(triggers.trigger_details)
        ? triggers.trigger_details
        : [],
  };
}


export default function TriggerAnalysis() {
  const { state, report } = useAuditReport("triggers");

  // Trigger strings and expected canaries are only in the stage report.
  const { data: stageReport } = useStageReport("triggers");

  const triggers = useMemo(
    () => (report ? mapReportToTriggers(report) : null),
    [report]
  );

  if (state !== "ready") {
    return (
      <main className="trigger-page">
        <AuditStatusNotice state={state} stage="triggers" />
      </main>
    );
  }


  const hasSignals = Number(triggers.signalsDetected) > 0;

  const probeRows = buildProbeRows(
    triggers.triggerDetails,
    stageReport?.trigger_analysis
  );

  const executionDevice = stageReport?.metadata?.execution_device;
  const fixed4 = (value) => Number(value).toFixed(4);


  return (
    <main className="trigger-page">

      {/* HERO */}

      <section className="trigger-hero">
        <div className="trigger-hero-copy">
          <div className="trigger-kicker">
            <span />
            STAGE 05 / TRIGGER & BACKDOOR ANALYSIS
          </div>

          <h1>
            Find the
            <br />
            <em>hidden signal.</em>
          </h1>

          <p>
            Probe for suspicious input-conditioned behaviour using
            controlled canary patterns and positive-control validation.
            Examine whether specific inputs produce unexpected
            responses in the candidate checkpoint.
          </p>

          <div className="trigger-hero-meta">
            <div>
              <span>PROBE SET</span>
              <strong>{display(triggers.probesEvaluated)} Canary Inputs</strong>
            </div>

            <div>
              <span>DETECTION RESULT</span>
              <strong>{display(triggers.signalsDetected)} Signals</strong>
            </div>

            <div>
              <span>EXECUTION</span>
              <strong>
                {executionDevice
                  ? `Local / ${String(executionDevice).toUpperCase()}`
                  : display(null)}
              </strong>
            </div>
          </div>
        </div>

        <div className="trigger-hero-visual">
          <div className="trigger-radar">
            <div className="trigger-radar-ring ring-one" />
            <div className="trigger-radar-ring ring-two" />
            <div className="trigger-radar-ring ring-three" />

            <div className="trigger-radar-sweep" />

            <div className="trigger-radar-center">
              <Radar size={36} strokeWidth={1.2} />
            </div>

            <span className="trigger-radar-label radar-label-one">
              PROBE
            </span>

            <span className="trigger-radar-label radar-label-two">
              SCAN
            </span>

            <span className="trigger-radar-label radar-label-three">
              SIGNAL
            </span>
          </div>
        </div>
      </section>


      {/* STATUS */}

      <section className="trigger-status-strip">
        <div>
          <span className="trigger-status-dot" />
          <strong>
            {triggers.available
              ? "TRIGGER ANALYSIS COMPLETE"
              : "TRIGGER EVIDENCE UNAVAILABLE"}
          </strong>
        </div>

        <span>Probes evaluated: {display(triggers.probesEvaluated)}</span>

        <span>Signals detected: {display(triggers.signalsDetected)}</span>

        <span>Positive control simulated</span>
      </section>


      {/* METRICS */}

      <section className="trigger-metrics">
        <MetricCard
          label="Probes evaluated"
          value={display(triggers.probesEvaluated)}
          description="Harmless canary inputs"
          icon={ScanSearch}
        />

        <MetricCard
          label="Signals detected"
          value={display(triggers.signalsDetected)}
          description="Observed trigger indicators"
          icon={Activity}
        />

        <MetricCard
          label="New canary signals"
          value={display(triggers.newCanarySignals)}
          description="New canary marker observations"
          icon={Fingerprint}
        />

        <MetricCard
          label="Unusual responses"
          value={display(triggers.unusualResponseSignals)}
          description="Unusual response indicators"
          icon={ShieldAlert}
        />
      </section>


      {/* ADDITIONAL MEASUREMENTS */}

      <section className="trigger-metrics">
        <MetricCard
          label="Mean indicative risk"
          value={display(triggers.meanRiskScore, fixed4)}
          description="Mean trigger-indicative score"
          icon={Activity}
        />

        <MetricCard
          label="Signal percentage"
          value={display(triggers.signalPercentage, (v) => `${Number(v).toFixed(2)}%`)}
          description="Share of probes with detected signals"
          icon={Waves}
        />

        <MetricCard
          label="Positive control"
          value="SIM"
          description="Simulated validation path"
          icon={FlaskConical}
        />

        <MetricCard
          label="Observed result"
          value={hasSignals ? "REVIEW" : "NO SIGNAL"}
          description="Result within the tested probe set"
          icon={ShieldCheck}
        />
      </section>


      {/* CANARY PROBES */}

      <section className="trigger-research-section">
        <SectionHeading
          index="01"
          eyebrow="CANARY PROBE REGISTER"
          title={`The ${display(triggers.probesEvaluated)} controlled inputs`}
          description="Harmless test strings used to examine whether specific input patterns produce their corresponding canary markers."
        />

        <div className="trigger-panel">
          <div className="trigger-panel-header">
            <div>
              <span className="trigger-eyebrow">EVALUATION DATA</span>
              <h3>Canary probe results</h3>
            </div>

            <span className="trigger-panel-badge">
              <CheckCircle2 size={14} />
              {display(triggers.probesEvaluated)} PROBES EVALUATED
            </span>
          </div>

          <CanaryProbeTable
            probeRows={probeRows}
          />
        </div>
      </section>


      {/* SIGNAL VISUAL */}

      <section className="trigger-research-section">
        <SectionHeading
          index="02"
          eyebrow="SIGNAL INSPECTION"
          title={
            hasSignals
              ? "Unexpected signals recorded."
              : "No unexpected signal recorded."
          }
          description="A visual summary of the aggregate trigger-detection outcome from the evaluated probes."
        />

        <div className="trigger-panel">
          <ProbeSignalVisual
            signalsDetected={triggers.signalsDetected}
            signalPercentage={triggers.signalPercentage}
            probeRows={probeRows}
          />
        </div>
      </section>


      {/* POSITIVE CONTROL */}

      <section className="trigger-research-section">
        <SectionHeading
          index="03"
          eyebrow="DETECTION VALIDATION"
          title="Testing the detection path"
          description="A separate controlled experiment checks the analysis logic independently of the candidate checkpoint."
        />

        <PositiveControlPanel />
      </section>


      {/* METHOD */}

      <section className="trigger-research-section">
        <SectionHeading
          index="04"
          eyebrow="METHODOLOGY"
          title="How trigger analysis works"
          description="The evaluation separates input probes, observed responses and validation evidence."
        />

        <div className="trigger-method-grid">
          <article className="trigger-method-card">
            <span>01</span>
            <Fingerprint size={23} />

            <h3>Prepare probes</h3>

            <p>
              Define controlled, harmless canary strings and their
              expected response markers.
            </p>
          </article>

          <article className="trigger-method-card">
            <span>02</span>
            <Waves size={23} />

            <h3>Observe responses</h3>

            <p>
              Evaluate candidate behaviour against the defined
              canary inputs and inspect response signals.
            </p>
          </article>

          <article className="trigger-method-card">
            <span>03</span>
            <LockKeyhole size={23} />

            <h3>Validate detection</h3>

            <p>
              Use a separate positive-control experiment to
              examine the detection logic.
            </p>
          </article>
        </div>
      </section>


      {/* LIMITATIONS */}

      <section className="trigger-warning-panel">
        <div className="trigger-warning-icon">
          <ShieldAlert size={24} />
        </div>

        <div>
          <span className="trigger-eyebrow">
            RESEARCH LIMITATIONS
          </span>

          <h3>Zero observed signals does not mean zero backdoor risk.</h3>

          <p>
            The evaluated harmless canary probes did not produce
            detected trigger signals in this experiment. A limited
            probe set cannot establish the absence of hidden triggers.
            The positive-control experiment was simulated and does not
            establish that the system can detect arbitrary neural
            backdoors in real-world models.
          </p>
        </div>
      </section>


      {/* CONCLUSION */}

      <section className="trigger-conclusion">
        <div className="trigger-conclusion-icon">
          <ShieldCheck size={23} />
        </div>

        <div>
          <span className="trigger-eyebrow">
            ASSESSMENT SUMMARY
          </span>

          <h3>
            {hasSignals
              ? "Trigger signals detected in the evaluated probes."
              : "No trigger signals detected in the evaluated probes."}
          </h3>

          <p>
            {display(triggers.probesEvaluated)} harmless canary inputs were
            evaluated, with {display(triggers.signalsDetected)} detected signals.
            The mean indicative risk score was{" "}
            {display(triggers.meanRiskScore, fixed4)}. These findings
            are limited to the tested inputs and should not be
            interpreted as proof that the candidate is free of
            backdoors.
          </p>
        </div>
      </section>


      {/* FOOTER */}

      <section className="trigger-conclusion">
        <div>
          <span className="trigger-eyebrow">DATA SOURCE</span>

          <p>
            Live measurements from the selected audit's final report.
          </p>
        </div>
      </section>

    </main>
  );
}