import { useMemo, useState } from 'react';
import { Play } from 'lucide-react';
import { CircuitEditor } from './components/CircuitEditor';
import { StateVisualizations } from './components/StateVisualizations';
import { QasmAndCodePanel } from './components/QasmAndCodePanel';
import { CloudExecutionPanel } from './components/CloudExecutionPanel';
import { ClassicalComparisonLab } from './components/ClassicalComparisonLab';
import { PitchDeckSection } from './components/PitchDeckSection';
import { AutopilotPanel } from './components/AutopilotPanel';
import type { CircuitViewSyncPayload } from './lib/autopilotRunner';
import { UI_COPY, useLanguage } from './lib/i18n';
import {
  PRESET_CIRCUITS,
  exportCircuitToQasm,
  exportCircuitToTypeScript,
  simulateCircuit,
  type BackendExecutionResponse,
  type BackendProfile,
  type CircuitGate,
  type PresetCircuit,
} from './lib/quantumEngine';

export default function App() {
  const { lang, setLang } = useLanguage();
  const copy = UI_COPY[lang];

  const initialPreset = PRESET_CIRCUITS[0]; // Bell State (|Φ+⟩)
  const [numQubits, setNumQubits] = useState<number>(initialPreset.numQubits);
  const [numColumns, setNumColumns] = useState<number>(6);
  const [gates, setGates] = useState<CircuitGate[]>(initialPreset.gates);
  const [activeStep, setActiveStep] = useState<number>(2);
  const [lastResult, setLastResult] = useState<BackendExecutionResponse | null>(null);
  const [isExecuting, setIsExecuting] = useState<boolean>(false);

  const simulation = useMemo(
    () => simulateCircuit(numQubits, gates, numColumns, lang),
    [numQubits, gates, numColumns, lang]
  );

  const qasmCode = useMemo(
    () => exportCircuitToQasm(numQubits, gates),
    [numQubits, gates]
  );

  const tsCode = useMemo(
    () => exportCircuitToTypeScript(numQubits, gates, lang),
    [numQubits, gates, lang]
  );

  const handleChangeNumQubits = (nextQubits: number) => {
    setNumQubits(nextQubits);
    setGates((prev) => prev.filter((g) => g.targets.every((t) => t < nextQubits)));
  };

  const handleSelectPreset = (preset: PresetCircuit) => {
    setNumQubits(preset.numQubits);
    setGates(preset.gates);
    const maxStep = preset.gates.reduce((m, g) => Math.max(m, g.step), 0);
    setNumColumns(Math.max(6, maxStep + 2));
    setActiveStep(maxStep + 1);
  };

  const handleApplyQasm = (parsedQubits: number, parsedGates: CircuitGate[]) => {
    setNumQubits(parsedQubits);
    setGates(parsedGates);
    const maxStep = parsedGates.reduce((m, g) => Math.max(m, g.step), 0);
    setNumColumns(Math.max(6, maxStep + 2));
    setActiveStep(maxStep + 1);
  };

  const handleSyncFromAutopilot = (sync: CircuitViewSyncPayload) => {
    setNumQubits(sync.numQubits);
    setGates(sync.gates);
    const maxStep = sync.gates.reduce((m, g) => Math.max(m, g.step), -1);
    setNumColumns(Math.max(6, maxStep + 2));
    setActiveStep(sync.activeStep);
    if (sync.backendResult !== undefined) {
      setLastResult(sync.backendResult);
    }
  };

  const handleExecuteBackend = async (options?: {
    shots?: number;
    backendProfile?: BackendProfile;
    bridgeUrl?: string;
    useIbmRuntime?: boolean;
    waitForResult?: boolean;
  }) => {
    setIsExecuting(true);
    try {
      const res = await fetch('/api/quantum/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          qasm: qasmCode,
          shots: options?.shots ?? 1024,
          backendProfile: options?.backendProfile ?? 'node-ideal-sim',
          bridgeUrl: options?.bridgeUrl,
          useIbmRuntime: options?.useIbmRuntime ?? false,
          waitForResult: options?.waitForResult ?? true,
        }),
      });
      const data = (await res.json()) as BackendExecutionResponse;
      setLastResult(data);
    } catch (err) {
      setLastResult({
        jobId: 'qjob_client_err',
        status: 'ERROR',
        backendProfile: options?.backendProfile ?? 'node-ideal-sim',
        backendLabel: 'Express Backend',
        executionTimeMs: 0,
        numQubits,
        shots: options?.shots ?? 1024,
        qasmSent: qasmCode,
        counts: {},
        probabilities: {},
        marginalQubitProbOne: [],
        statevector: [],
        noiseApplied: false,
        error:
          err instanceof Error
            ? err.message
            : lang === 'en'
              ? 'Failed to connect to REST API server.'
              : 'Gagal terhubung ke server REST API.',
      });
    } finally {
      setIsExecuting(false);
    }
  };

  const handlePollBridgeJob = async (jobId: string, bridgeUrl: string, shots: number) => {
    setIsExecuting(true);
    try {
      const res = await fetch('/api/quantum/bridge-job', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId, bridgeUrl, shots }),
      });
      const data = (await res.json()) as BackendExecutionResponse;
      setLastResult((prev) => ({
        ...data,
        qasmSent: data.qasmSent || prev?.qasmSent || qasmCode,
      }));
    } catch (err) {
      setLastResult((prev) => ({
        jobId,
        status: 'ERROR',
        backendProfile: 'external-qiskit-bridge',
        backendLabel: 'IBM Quantum Physical QPU',
        executionTimeMs: 0,
        numQubits,
        shots,
        qasmSent: prev?.qasmSent || qasmCode,
        counts: {},
        probabilities: {},
        marginalQubitProbOne: [],
        statevector: [],
        noiseApplied: true,
        error:
          err instanceof Error
            ? err.message
            : lang === 'en'
              ? 'Failed to poll IBM job status.'
              : 'Gagal memeriksa status job IBM Quantum.',
      }));
    } finally {
      setIsExecuting(false);
    }
  };

  const scrollToRestApiAndRun = () => {
    const el = document.getElementById('rest-api');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
    void handleExecuteBackend();
  };

  const finalBellProbs = simulation.finalState.basisStates
    .filter((b) => b.probability > 0.001)
    .map((b) => `${(b.probability * 100).toFixed(0)}% |${b.ket}⟩`)
    .join(' · ');

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar: strict 3-zone contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#sirkuit"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            KuantumLab
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#sirkuit"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              {copy.nav.circuit}
            </a>
            <a
              href="#autopilot"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              {copy.nav.autopilot}
            </a>
            <a
              href="#openqasm"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              {copy.nav.openqasm}
            </a>
            <a
              href="#rest-api"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              {copy.nav.restApi}
            </a>
            <a
              href="#deck-teknis"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              {copy.nav.deck}
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={scrollToRestApiAndRun}
              disabled={isExecuting}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{isExecuting ? copy.nav.running : copy.nav.runBackend}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 space-y-8">
        {/* Intro Header + Workspace Language Switcher */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-slate-200">
          <div className="max-w-2xl space-y-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
              {copy.hero.title}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {copy.hero.subtitle}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-3 shrink-0">
            {/* Bilingual ID / EN Segmented Switch */}
            <div
              className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
              role="group"
              aria-label={copy.hero.languageLabel}
            >
              <button
                type="button"
                onClick={() => setLang('id')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  lang === 'id'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Indonesia
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  lang === 'en'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                English
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-slate-600">
              <span>
                {numQubits} {copy.hero.qubitUnit}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {gates.length} {copy.hero.gateUnit}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-900 font-medium">
                {finalBellProbs || '100% |00⟩'}
              </span>
            </div>
          </div>
        </section>

        {/* Stage 1: Interactive TypeScript Circuit Builder */}
        <section id="sirkuit" className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-lg font-semibold text-slate-900">
              {copy.sections.s1Title}
            </h2>
            <span className="text-xs text-slate-500 hidden sm:inline">
              {copy.sections.s1Hint}
            </span>
          </div>

          <CircuitEditor
            numQubits={numQubits}
            numColumns={numColumns}
            gates={gates}
            activeStep={activeStep}
            onChangeNumQubits={handleChangeNumQubits}
            onAddColumn={() => setNumColumns((c) => Math.min(32, c + 1))}
            onUpdateGates={(next) => {
              setGates(next);
              const maxStep = next.reduce((m, g) => Math.max(m, g.step), -1);
              setNumColumns((c) => Math.max(c, maxStep + 2, 6));
              setActiveStep((prev) => Math.min(prev, maxStep + 1));
            }}
            onSelectPreset={handleSelectPreset}
            onActiveStepChange={setActiveStep}
          />
        </section>

        {/* Stage 2: Statevector, Probabilities & Bloch Spheres */}
        <section id="visualisasi" className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-lg font-semibold text-slate-900">
              {copy.sections.s2Title}
            </h2>
            <span className="text-xs text-slate-500 hidden sm:inline">
              {copy.sections.s2Hint}
            </span>
          </div>

          <StateVisualizations
            snapshots={simulation.snapshots}
            activeStep={activeStep}
            onSelectStep={setActiveStep}
          />
        </section>

        {/* Stage 3: Autopilot Test Runner & AI Failure Diagnostics */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-lg font-semibold text-slate-900">
              {copy.sections.sAutopilotTitle}
            </h2>
            <span className="text-xs text-slate-500 hidden sm:inline">
              {copy.sections.sAutopilotHint}
            </span>
          </div>

          <AutopilotPanel
            onSyncCircuitView={handleSyncFromAutopilot}
            onSyncBackendResult={(res) => setLastResult(res)}
          />
        </section>

        {/* Stage 3: OpenQASM 2.0 & Code Sync */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-lg font-semibold text-slate-900">
              {copy.sections.s3Title}
            </h2>
            <span className="text-xs text-slate-500 hidden sm:inline">
              {copy.sections.s3Hint}
            </span>
          </div>

          <QasmAndCodePanel
            qasmCode={qasmCode}
            tsCode={tsCode}
            onApplyQasm={handleApplyQasm}
          />
        </section>

        {/* Stage 4: REST API Execution */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-lg font-semibold text-slate-900">
              {copy.sections.s4Title}
            </h2>
            <span className="text-xs text-slate-500 hidden sm:inline">
              {copy.sections.s4Hint}
            </span>
          </div>

          <CloudExecutionPanel
            qasmCode={qasmCode}
            lastResult={lastResult}
            isExecuting={isExecuting}
            onExecute={(opts) => void handleExecuteBackend(opts)}
            onPollJob={(jobId, bridgeUrl, shots) =>
              void handlePollBridgeJob(jobId, bridgeUrl, shots)
            }
          />
        </section>

        {/* Stage 5: Classical TypeScript vs Quantum Gates & Reversibility */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-lg font-semibold text-slate-900">
              {copy.sections.s5Title}
            </h2>
            <span className="text-xs text-slate-500 hidden sm:inline">
              {copy.sections.s5Hint}
            </span>
          </div>

          <ClassicalComparisonLab onLoadCircuit={handleApplyQasm} />
        </section>

        {/* Stage 6: Technical Pitch Deck & Competition Guide */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-lg font-semibold text-slate-900">
              {copy.sections.s6Title}
            </h2>
            <span className="text-xs text-slate-500 hidden sm:inline">
              {copy.sections.s6Hint}
            </span>
          </div>

          <PitchDeckSection />
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>{copy.footer.left}</span>
          <span className="font-mono">{copy.footer.right}</span>
        </div>
      </footer>
    </div>
  );
}
