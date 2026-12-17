import React, { useMemo, useState } from 'react';
import { Bot, CheckCircle2, Code2, Eye, Play, Sparkles, XCircle } from 'lucide-react';
import { UI_COPY, useLanguage } from '../lib/i18n';
import {
  AUTOPILOT_PRESET_SUITES,
  analyzeFailedAutopilotTests,
  createKuantumLabEngineAdapter,
  generateTestSuiteWithAI,
  runAutopilotSuite,
  type AiFailureAnalysisResult,
  type CircuitViewSyncPayload,
  type TestCaseReport,
  type TestSuitePayload,
} from '../lib/autopilotRunner';
import type { BackendExecutionResponse, BackendProfile } from '../lib/quantumEngine';

interface AutopilotPanelProps {
  onSyncCircuitView: (sync: CircuitViewSyncPayload) => void;
  onSyncBackendResult: (result: BackendExecutionResponse) => void;
}

export const AutopilotPanel: React.FC<AutopilotPanelProps> = ({
  onSyncCircuitView,
  onSyncBackendResult,
}) => {
  const { lang } = useLanguage();
  const copy = UI_COPY[lang].autopilot;

  const initialPreset = AUTOPILOT_PRESET_SUITES[0];
  const [selectedPresetId, setSelectedPresetId] = useState<string>(initialPreset.id);
  const [suiteJson, setSuiteJson] = useState<string>(() =>
    JSON.stringify(initialPreset.payload, null, 2)
  );
  const [inputTab, setInputTab] = useState<'prompt' | 'json'>('prompt');
  const [naturalPrompt, setNaturalPrompt] = useState<string>(
    lang === 'en'
      ? 'Test 2 qubits: 1) Apply H, S, T on q[0] then reverse with U† back to |00⟩ 100% phase 0°; 2) Apply X on q[0] without inverse and verify |01⟩.'
      : 'Uji 2 qubit: 1) Pasang H, S, T pada q[0] lalu balikkan U† kembali ke |00⟩ 100% fase 0°; 2) Pasang X pada q[0] tanpa balikan harus menghasilkan |01⟩.'
  );
  const [autoAnalyzeOnFail, setAutoAnalyzeOnFail] = useState<boolean>(true);
  const [includeBackend, setIncludeBackend] = useState<boolean>(true);
  const [backendProfile, setBackendProfile] = useState<BackendProfile>('node-ideal-sim');

  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [progressLogs, setProgressLogs] = useState<string[]>([]);
  const [reports, setReports] = useState<TestCaseReport[]>([]);
  const [aiAnalyses, setAiAnalyses] = useState<AiFailureAnalysisResult[]>([]);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);

  const parsedSuite = useMemo<{
    suite: TestSuitePayload | null;
    error: string | null;
  }>(() => {
    try {
      const obj = JSON.parse(suiteJson) as TestSuitePayload;
      if (!obj || !Array.isArray(obj.tests)) {
        return {
          suite: null,
          error:
            lang === 'en'
              ? 'JSON must contain a "tests" array.'
              : 'JSON harus memuat array "tests".',
        };
      }
      return { suite: obj, error: null };
    } catch (err) {
      return {
        suite: null,
        error: err instanceof Error ? err.message : 'Syntax error',
      };
    }
  }, [suiteJson, lang]);

  const handleLoadPreset = (presetId: string) => {
    const preset = AUTOPILOT_PRESET_SUITES.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedPresetId(preset.id);
    const cloned: TestSuitePayload = {
      ...preset.payload,
      defaultBackend: {
        ...preset.payload.defaultBackend,
        enabled: includeBackend,
        shots: preset.payload.defaultBackend?.shots ?? 1024,
      },
    };
    setSuiteJson(JSON.stringify(cloned, null, 2));
    setErrorMessage(null);
  };

  const executeSuitePayload = async (suiteToRun: TestSuitePayload) => {
    setErrorMessage(null);
    setIsRunning(true);
    setProgressLogs([]);
    setReports([]);
    setAiAnalyses([]);
    setSelectedReportId(null);

    const effectiveSuite: TestSuitePayload = {
      ...suiteToRun,
      defaultBackend: {
        enabled: includeBackend,
        shots: suiteToRun.defaultBackend?.shots ?? 1024,
        backendProfile,
        ...(backendProfile === 'external-qiskit-bridge'
          ? { bridgeUrl: suiteToRun.defaultBackend?.bridgeUrl ?? 'http://127.0.0.1:8000/execute' }
          : {}),
      },
    };

    try {
      const adapter = createKuantumLabEngineAdapter(onSyncCircuitView);
      const nextReports = await runAutopilotSuite(effectiveSuite, adapter, {
        lang,
        onProgress: (msg) => {
          setProgressLogs((prev) => [...prev.slice(-24), msg]);
        },
        onSyncBackendResult,
      });

      setReports(nextReports);
      const firstFail = nextReports.find((r) => !r.passed);
      const focusReport = firstFail ?? nextReports[0] ?? null;
      if (focusReport) {
        setSelectedReportId(focusReport.id);
        onSyncCircuitView({
          numQubits: focusReport.numQubits,
          gates: focusReport.circuitGates,
          activeStep:
            focusReport.circuitGates.reduce((m, g) => Math.max(m, g.step), 0) + 1,
          backendResult: focusReport.backend?.raw ?? null,
        });
      }

      if (firstFail && autoAnalyzeOnFail) {
        setAnalyzingId('ALL_FAILED');
        const analyses = await analyzeFailedAutopilotTests(nextReports, {
          lang,
          onAnalysis: (res) => {
            setAiAnalyses((prev) => [
              ...prev.filter((item) => item.testId !== res.testId),
              res,
            ]);
          },
        });
        setAiAnalyses(analyses);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setAnalyzingId(null);
      setIsRunning(false);
    }
  };

  const handleRunCurrentSuite = async () => {
    if (!parsedSuite.suite) {
      setErrorMessage(`${copy.jsonInvalid} ${parsedSuite.error ?? ''}`);
      return;
    }
    await executeSuitePayload(parsedSuite.suite);
  };

  const handleGenerateWithAi = async (autoRunAfter: boolean) => {
    setErrorMessage(null);
    setIsGenerating(true);
    try {
      const generated = await generateTestSuiteWithAI(naturalPrompt, {
        lang,
        defaultBackendEnabled: includeBackend,
        shots: 1024,
      });
      setSelectedPresetId('custom-ai');
      setSuiteJson(JSON.stringify(generated, null, 2));
      if (autoRunAfter) {
        await executeSuitePayload(generated);
      } else {
        setInputTab('json');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAnalyzeSingleReport = async (report: TestCaseReport) => {
    setAnalyzingId(report.id);
    try {
      const results = await analyzeFailedAutopilotTests([report], { lang });
      if (results.length > 0) {
        setAiAnalyses((prev) => [
          ...prev.filter((item) => item.testId !== results[0].testId),
          results[0],
        ]);
      }
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleInspectReport = (report: TestCaseReport, scrollToCanvas = false) => {
    setSelectedReportId(report.id);
    const maxStep = report.circuitGates.reduce((m, g) => Math.max(m, g.step), 0);
    onSyncCircuitView({
      numQubits: report.numQubits,
      gates: report.circuitGates,
      activeStep: maxStep + 1,
      backendResult: report.backend?.raw ?? null,
    });
    if (scrollToCanvas) {
      document.getElementById('sirkuit')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const passCount = reports.filter((r) => r.passed).length;
  const failCount = reports.length - passCount;

  const activeReport =
    reports.find((r) => r.id === selectedReportId) ??
    reports.find((r) => !r.passed) ??
    reports[0] ??
    null;

  const activeAnalysis = activeReport
    ? aiAnalyses.find((a) => a.testId === activeReport.id)
    : undefined;

  return (
    <div id="autopilot" className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
      {/* Header & Primary Run Action */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h3 className="text-base font-semibold text-slate-900">{copy.title}</h3>
          <p className="text-xs text-slate-600 mt-0.5">{copy.subtitle}</p>
        </div>

        <button
          type="button"
          disabled={isRunning || isGenerating || Boolean(parsedSuite.error)}
          onClick={() => void handleRunCurrentSuite()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Play className="w-3.5 h-3.5" />
          <span>{isRunning ? copy.runningBtn : copy.runBtn}</span>
        </button>
      </div>

      {/* Preset Suite Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 mr-1">
            {copy.presetsLabel}
          </span>
          {AUTOPILOT_PRESET_SUITES.map((preset) => {
            const active = selectedPresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleLoadPreset(preset.id)}
                title={lang === 'en' ? preset.descEn : preset.descId}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-sky-600 bg-sky-50 text-sky-900'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {lang === 'en' ? preset.labelEn : preset.labelId}
              </button>
            );
          })}
        </div>

        {/* Mode Switch: Natural Language AI vs JSON Editor */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => setInputTab('prompt')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              inputTab === 'prompt'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{copy.tabPrompt}</span>
          </button>
          <button
            type="button"
            onClick={() => setInputTab('json')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              inputTab === 'json'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>{copy.tabJson}</span>
          </button>
        </div>
      </div>

      {/* Input Area */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
        {inputTab === 'prompt' ? (
          <div className="space-y-3">
            <label
              htmlFor="autopilot-nl-input"
              className="block text-xs font-semibold text-slate-800"
            >
              {copy.promptLabel}
            </label>
            <textarea
              id="autopilot-nl-input"
              rows={3}
              value={naturalPrompt}
              onChange={(e) => setNaturalPrompt(e.target.value)}
              placeholder={copy.promptPlaceholder}
              className="w-full px-3 py-2.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 leading-relaxed"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeBackend}
                    onChange={(e) => setIncludeBackend(e.target.checked)}
                    className="rounded border-slate-300 accent-sky-600 cursor-pointer"
                  />
                  <span>{copy.includeBackendLabel}</span>
                </label>

                {includeBackend && (
                  <select
                    aria-label={copy.backendLabel}
                    value={backendProfile}
                    onChange={(e) => setBackendProfile(e.target.value as BackendProfile)}
                    className="px-2 py-1 text-xs text-slate-800 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500 cursor-pointer"
                  >
                    <option value="node-ideal-sim">Node.js Ideal</option>
                    <option value="simulated-superconducting-qpu">
                      {lang === 'en' ? 'Simulated QPU (Noise)' : 'QPU Simulasi (Noise)'}
                    </option>
                    <option value="external-qiskit-bridge">Qiskit Bridge (127.0.0.1:8000)</option>
                  </select>
                )}

                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoAnalyzeOnFail}
                    onChange={(e) => setAutoAnalyzeOnFail(e.target.checked)}
                    className="rounded border-slate-300 accent-sky-600 cursor-pointer"
                  />
                  <span>{copy.autoAnalyzeLabel}</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isGenerating || isRunning || !naturalPrompt.trim()}
                  onClick={() => void handleGenerateWithAi(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copy.generateOnlyBtn}
                </button>
                <button
                  type="button"
                  disabled={isGenerating || isRunning || !naturalPrompt.trim()}
                  onClick={() => void handleGenerateWithAi(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span>{isGenerating ? copy.generatingBtn : copy.generateRunBtn}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="autopilot-json-input"
                className="text-xs font-semibold text-slate-800"
              >
                {copy.jsonLabel}
              </label>
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeBackend}
                    onChange={(e) => setIncludeBackend(e.target.checked)}
                    className="rounded border-slate-300 accent-sky-600 cursor-pointer"
                  />
                  <span>{copy.includeBackendLabel}</span>
                </label>

                {includeBackend && (
                  <select
                    aria-label={copy.backendLabel}
                    value={backendProfile}
                    onChange={(e) => setBackendProfile(e.target.value as BackendProfile)}
                    className="px-2 py-1 text-xs text-slate-800 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500 cursor-pointer"
                  >
                    <option value="node-ideal-sim">Node.js Ideal</option>
                    <option value="simulated-superconducting-qpu">
                      {lang === 'en' ? 'Simulated QPU (Noise)' : 'QPU Simulasi (Noise)'}
                    </option>
                    <option value="external-qiskit-bridge">Qiskit Bridge (127.0.0.1:8000)</option>
                  </select>
                )}

                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoAnalyzeOnFail}
                    onChange={(e) => setAutoAnalyzeOnFail(e.target.checked)}
                    className="rounded border-slate-300 accent-sky-600 cursor-pointer"
                  />
                  <span>{copy.autoAnalyzeLabel}</span>
                </label>
              </div>
            </div>

            <textarea
              id="autopilot-json-input"
              rows={10}
              value={suiteJson}
              onChange={(e) => setSuiteJson(e.target.value)}
              spellCheck={false}
              className="w-full px-3 py-2.5 text-xs font-mono bg-slate-900 text-slate-100 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 leading-relaxed"
            />
            {parsedSuite.error && (
              <p className="text-xs font-medium text-rose-700">
                ✖ {copy.jsonInvalid} {parsedSuite.error}
              </p>
            )}
          </div>
        )}
      </div>

      {errorMessage && (
        <div className="p-3 rounded-lg border border-rose-200 bg-rose-50 text-xs text-rose-800">
          ✖ {errorMessage}
        </div>
      )}

      {/* Results & Diagnostics Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Test Case Reports */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-slate-600">
              <span>
                {copy.totalLabel}: <strong className="text-slate-900">{reports.length}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-700 font-semibold">
                ● {copy.passLabel}: {passCount}
              </span>
              <span aria-hidden="true">·</span>
              <span className={failCount > 0 ? 'text-rose-700 font-semibold' : 'text-slate-500'}>
                ✖ {copy.failLabel}: {failCount}
              </span>
            </div>

            {parsedSuite.suite && (
              <span className="text-xs text-slate-500 truncate max-w-xs">
                {parsedSuite.suite.suiteName}
              </span>
            )}
          </div>

          {reports.length === 0 ? (
            <div className="min-h-[200px] border border-dashed border-slate-200 rounded-lg bg-slate-50/60 flex flex-col items-center justify-center text-center px-4 py-8">
              <p className="text-sm font-medium text-slate-700">{copy.emptyTitle}</p>
              <p className="text-xs text-slate-500 mt-1 max-w-md">{copy.emptyDesc}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {reports.map((report) => {
                const isSelected = activeReport?.id === report.id;
                return (
                  <div
                    key={report.id}
                    onClick={() => handleInspectReport(report, false)}
                    className={`rounded-lg border p-3.5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-sky-600 bg-sky-50/40'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div
                        className="flex items-center gap-2 flex-1 min-w-0"
                        title={`${report.id} — ${report.name}`}
                      >
                        {report.passed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        )}
                        <span className="text-xs font-semibold text-slate-900 truncate">
                          {report.id} — {report.name}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={`text-xs font-mono font-semibold ${
                            report.passed ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {report.passed ? `● ${copy.passLabel}` : `✖ ${copy.failLabel}`}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleInspectReport(report, true);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>{copy.inspectBtn}</span>
                        </button>
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-slate-600">
                      <span>
                        {copy.finalBasisLabel}:{' '}
                        <strong className="text-slate-900">
                          |{report.snapshot.basis}⟩ (
                          {(report.snapshot.probability * 100).toFixed(2)}%)
                        </strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {copy.phaseLabel}:{' '}
                        <strong className="text-slate-900">{report.snapshot.phaseDeg}°</strong>
                      </span>
                      {report.backend?.topState && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {copy.backendLabel}:{' '}
                            <strong className="text-sky-700">
                              |{report.backend.topState}⟩ (
                              {((report.backend.topProbability ?? 0) * 100).toFixed(1)}%)
                            </strong>
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>
                        {copy.durationLabel}: {report.durationMs} ms
                      </span>
                    </div>

                    {!report.passed && report.reasons.length > 0 && (
                      <ul className="mt-2.5 pt-2 border-t border-rose-200/70 list-disc space-y-0.5 pl-4 text-xs text-rose-800">
                        {report.reasons.map((reason, idx) => (
                          <li key={idx}>{reason}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: AI Failure Diagnostics & Live Execution Log */}
        <div className="lg:col-span-5 space-y-4">
          {activeReport && !activeReport.passed ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                  <Bot className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    {copy.aiTitlePrefix} {activeReport.id}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={analyzingId !== null}
                  onClick={() => void handleAnalyzeSingleReport(activeReport)}
                  className="px-2.5 py-1 text-[11px] font-semibold text-amber-900 bg-white border border-amber-300 hover:bg-amber-100 disabled:opacity-50 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {analyzingId === activeReport.id || analyzingId === 'ALL_FAILED'
                    ? copy.analyzingBtn
                    : copy.analyzeBtn}
                </button>
              </div>

              {activeAnalysis ? (
                <div className="space-y-3 text-xs text-slate-800">
                  <p className="leading-relaxed font-medium text-slate-900">
                    {activeAnalysis.summary}
                  </p>

                  {activeAnalysis.suspectedCauses.length > 0 && (
                    <div>
                      <div className="font-semibold text-amber-900 mb-1">
                        {copy.aiCausesTitle}
                      </div>
                      <ul className="list-disc space-y-1 pl-4 text-slate-700">
                        {activeAnalysis.suspectedCauses.map((cause, idx) => (
                          <li key={idx}>{cause}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {activeAnalysis.qasmOrInverseFixes.length > 0 && (
                    <div>
                      <div className="font-semibold text-emerald-900 mb-1">
                        {copy.aiFixesTitle}
                      </div>
                      <ul className="list-disc space-y-1 pl-4 text-slate-700">
                        {activeAnalysis.qasmOrInverseFixes.map((fix, idx) => (
                          <li key={idx}>{fix}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-amber-900/80">{copy.aiPending}</p>
              )}
            </div>
          ) : null}

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2">
            <div className="text-xs font-semibold text-slate-800">
              {copy.liveLogLabel}
            </div>
            {progressLogs.length === 0 ? (
              <p className="text-[11px] font-mono text-slate-500">
                — {lang === 'en' ? 'Idle. Ready to run suite.' : 'Siap menjalankan suite.'}
              </p>
            ) : (
              <div className="max-h-56 overflow-y-auto space-y-1 font-mono text-[11px] text-slate-700">
                {progressLogs.map((line, i) => (
                  <div key={i} className="leading-snug">
                    {line}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
