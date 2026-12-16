import React, { useState } from 'react';
import { Activity, Play, RefreshCw, Server } from 'lucide-react';
import { UI_COPY, useLanguage } from '../lib/i18n';
import type {
  BackendExecutionResponse,
  BackendProfile,
} from '../lib/quantumEngine';

interface CloudExecutionPanelProps {
  qasmCode: string;
  lastResult: BackendExecutionResponse | null;
  isExecuting: boolean;
  onExecute: (options: {
    shots: number;
    backendProfile: BackendProfile;
    bridgeUrl?: string;
    useIbmRuntime?: boolean;
    waitForResult?: boolean;
  }) => void;
  onPollJob?: (jobId: string, bridgeUrl: string, shots: number) => void;
}

export const CloudExecutionPanel: React.FC<CloudExecutionPanelProps> = ({
  qasmCode,
  lastResult,
  isExecuting,
  onExecute,
  onPollJob,
}) => {
  const { lang } = useLanguage();
  const copy = UI_COPY[lang].cloudPanel;

  const backendOptions: {
    id: BackendProfile;
    title: string;
    subtitle: string;
  }[] = [
    {
      id: 'node-ideal-sim',
      title: copy.backends.nodeIdealTitle,
      subtitle: copy.backends.nodeIdealSub,
    },
    {
      id: 'simulated-superconducting-qpu',
      title: copy.backends.qpuNoisyTitle,
      subtitle: copy.backends.qpuNoisySub,
    },
    {
      id: 'external-qiskit-bridge',
      title: copy.backends.bridgeTitle,
      subtitle: copy.backends.bridgeSub,
    },
  ];

  const [shots, setShots] = useState<number>(1024);
  const [backendProfile, setBackendProfile] =
    useState<BackendProfile>('node-ideal-sim');
  const [bridgeUrl, setBridgeUrl] = useState<string>('http://127.0.0.1:8000/execute');
  const [useIbmRuntime, setUseIbmRuntime] = useState<boolean>(false);
  const [asyncQueueMode, setAsyncQueueMode] = useState<boolean>(true);
  const [bridgeStatus, setBridgeStatus] = useState<{
    state: 'idle' | 'checking' | 'ok' | 'error';
    message?: string;
  }>({ state: 'idle' });
  const [inspectorTab, setInspectorTab] = useState<'counts' | 'payload'>('counts');

  const handleCheckBridge = async () => {
    setBridgeStatus({ state: 'checking', message: copy.checkingMsg });
    try {
      const res = await fetch('/api/quantum/bridge-health', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bridgeUrl }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        simulator?: string;
        ibmRuntimeConfigured?: boolean;
        error?: string;
      };
      if (res.ok && data.ok) {
        const connectedText = lang === 'en' ? 'Connected' : 'Terhubung';
        const ibmText = lang === 'en' ? 'IBM Token active' : 'IBM Token aktif';
        setBridgeStatus({
          state: 'ok',
          message: `${connectedText} · ${data.simulator ?? 'AerSimulator'}${
            data.ibmRuntimeConfigured ? ` · ${ibmText}` : ''
          }`,
        });
      } else {
        setBridgeStatus({
          state: 'error',
          message:
            data.error ??
            (lang === 'en' ? 'Bridge is not active yet.' : 'Bridge belum aktif.'),
        });
      }
    } catch {
      setBridgeStatus({
        state: 'error',
        message:
          lang === 'en'
            ? 'Failed to reach bridge via Express backend.'
            : 'Gagal memeriksa bridge lewat backend Express.',
      });
    }
  };

  const sortedEntries = lastResult?.counts
    ? Object.entries(lastResult.counts).sort((a, b) => b[1] - a[1])
    : [];

  const totalShots = lastResult?.shots || shots;

  const requestPreview = JSON.stringify(
    {
      qasm: qasmCode,
      shots,
      backendProfile,
      ...(backendProfile === 'external-qiskit-bridge'
        ? {
            bridgeUrl,
            useIbmRuntime,
            ...(useIbmRuntime ? { waitForResult: !asyncQueueMode } : {}),
          }
        : {}),
    },
    null,
    2
  );

  const isPhysicalIbmResult = Boolean(
    lastResult?.backendLabel?.startsWith('IBM Quantum Physical QPU')
  );

  return (
    <div id="rest-api" className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {copy.title}
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            {copy.subtitlePrefix}{' '}
            <span className="font-mono text-slate-800">POST /api/quantum/execute</span>{' '}
            {copy.subtitleSuffix}
          </p>
        </div>

        <button
          type="button"
          disabled={isExecuting}
          onClick={() =>
            onExecute({
              shots,
              backendProfile,
              bridgeUrl:
                backendProfile === 'external-qiskit-bridge' ? bridgeUrl : undefined,
              useIbmRuntime:
                backendProfile === 'external-qiskit-bridge' ? useIbmRuntime : false,
              waitForResult:
                backendProfile === 'external-qiskit-bridge' && useIbmRuntime
                  ? !asyncQueueMode
                  : true,
            })
          }
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Play className="w-3.5 h-3.5" />
          <span>{isExecuting ? copy.runningBtn : copy.runBtn}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-5">
        {/* Configuration Column */}
        <div className="lg:col-span-5 space-y-4">
          <div>
            <div className="text-xs font-semibold text-slate-800 mb-2">
              {copy.targetTitle}
            </div>
            <div className="space-y-2">
              {backendOptions.map((opt) => {
                const selected = backendProfile === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setBackendProfile(opt.id)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                      selected
                        ? 'border-sky-600 bg-sky-50/50'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">
                        {opt.title}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {selected ? copy.selectedBadge : ''}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                      {opt.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {backendProfile === 'external-qiskit-bridge' && (
            <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-3">
              <div>
                <label
                  htmlFor="bridge-url-input"
                  className="block text-xs font-semibold text-slate-800 mb-1.5"
                >
                  {copy.bridgeUrlLabel}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="bridge-url-input"
                    type="url"
                    value={bridgeUrl}
                    onChange={(e) => {
                      setBridgeUrl(e.target.value);
                      if (bridgeStatus.state !== 'idle') setBridgeStatus({ state: 'idle' });
                    }}
                    placeholder="http://127.0.0.1:8000/execute"
                    className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCheckBridge()}
                    disabled={bridgeStatus.state === 'checking'}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Activity className="w-3.5 h-3.5" />
                    <span>{copy.checkStatus}</span>
                  </button>
                </div>
              </div>

              {bridgeStatus.state !== 'idle' && (
                <div
                  className={`text-[11px] font-medium px-2.5 py-1.5 rounded border ${
                    bridgeStatus.state === 'ok'
                      ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                      : bridgeStatus.state === 'error'
                        ? 'text-rose-800 bg-rose-50 border-rose-200'
                        : 'text-slate-700 bg-white border-slate-200'
                  }`}
                >
                  {bridgeStatus.state === 'ok'
                    ? `● ${bridgeStatus.message}`
                    : bridgeStatus.state === 'error'
                      ? `✖ ${bridgeStatus.message}`
                      : bridgeStatus.message}
                </div>
              )}

              {/* IBM Quantum Physical QPU Toggle Card */}
              <div
                className={`rounded-lg border p-3 transition-colors ${
                  useIbmRuntime
                    ? 'border-sky-300 bg-sky-50/70'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <label className="flex items-start justify-between gap-3 cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      {copy.ibmToggle}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                      {useIbmRuntime ? copy.ibmActiveDesc : copy.ibmInactiveDesc}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={useIbmRuntime}
                    onChange={(e) => setUseIbmRuntime(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-sky-600 shrink-0 cursor-pointer"
                  />
                </label>

                {useIbmRuntime && (
                  <label className="mt-2.5 pt-2.5 border-t border-sky-200/80 flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={asyncQueueMode}
                      onChange={(e) => setAsyncQueueMode(e.target.checked)}
                      className="rounded border-slate-300 accent-sky-600 cursor-pointer"
                    />
                    <span>{copy.ibmAsyncToggle}</span>
                  </label>
                )}
              </div>

              <div className="text-[11px] text-slate-600 font-mono bg-white border border-slate-200 rounded px-2.5 py-2 overflow-x-auto">
                cd python_bridge &amp;&amp; pip install -r requirements.txt &amp;&amp; python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload --reload-exclude &quot;venv/*&quot;
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-800 mb-1.5">
              <label htmlFor="shots-slider">{copy.shotsLabel}</label>
              <span className="font-mono tabular-nums text-sky-700">
                {shots} {copy.shotsUnit}
              </span>
            </div>
            <input
              id="shots-slider"
              type="range"
              min={100}
              max={4096}
              step={128}
              value={shots}
              onChange={(e) => setShots(Number(e.target.value))}
              className="w-full accent-sky-600 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-400 mt-1">
              <span>100</span>
              <span>1024</span>
              <span>2048</span>
              <span>4096</span>
            </div>
          </div>
        </div>

        {/* Response & Payload Inspector Column */}
        <div className="lg:col-span-7 flex flex-col border border-slate-200 rounded-lg overflow-hidden">
          <div className="flex items-center justify-between gap-4 px-4 py-2.5 bg-slate-50 border-b border-slate-200">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <Server className="w-3.5 h-3.5 text-slate-500" />
              <span>{copy.resultsTitle}</span>
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-md">
              <button
                type="button"
                onClick={() => setInspectorTab('counts')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  inspectorTab === 'counts'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {copy.tabCounts}
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('payload')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  inspectorTab === 'payload'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {copy.tabPayload}
              </button>
            </div>
          </div>

          <div className="p-4 flex-1 bg-white">
            {inspectorTab === 'counts' ? (
              !lastResult ? (
                <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center px-4">
                  <p className="text-sm font-medium text-slate-700">
                    {copy.emptyTitle}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm">
                    {copy.emptyDesc}
                  </p>
                </div>
              ) : lastResult.status === 'ERROR' ? (
                <div className="p-4 rounded-lg border border-rose-200 bg-rose-50 text-xs text-rose-800 space-y-1">
                  <div className="font-semibold">
                    {copy.errorTitle} ({lastResult.jobId})
                  </div>
                  <div>{lastResult.error}</div>
                </div>
              ) : lastResult.status === 'QUEUED' ? (
                <div className="p-4 rounded-lg border border-sky-200 bg-sky-50 text-xs text-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-sky-900">
                      ● {copy.queuedTitle}
                    </span>
                    <span className="font-mono text-[11px] text-slate-600">
                      Job: {lastResult.jobId}
                    </span>
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    {lastResult.message || lastResult.backendLabel}
                  </p>
                  {onPollJob && (
                    <button
                      type="button"
                      disabled={isExecuting}
                      onClick={() => onPollJob(lastResult.jobId, bridgeUrl, lastResult.shots || shots)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{isExecuting ? copy.checkingJobBtn : copy.checkJobBtn}</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-slate-600 pb-3 border-b border-slate-100">
                    <span className="font-semibold text-emerald-700">
                      ● COMPLETED
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Job: {lastResult.jobId}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {lastResult.shots} {copy.shotsUnit}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{lastResult.executionTimeMs} ms</span>
                  </div>

                  <div className="space-y-2.5">
                    {sortedEntries.map(([ket, count]) => {
                      const pct = (count / totalShots) * 100;
                      return (
                        <div key={ket} className="space-y-1">
                          <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                            <span className="font-semibold text-slate-900">|{ket}⟩</span>
                            <span className="text-slate-700">
                              {count} / {totalShots} ({pct.toFixed(1)}%)
                            </span>
                          </div>
                          <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-slate-900 rounded-full transition-all duration-200"
                              style={{ width: `${Math.max(pct, 1.5)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {lastResult.noiseApplied && (
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
                      {isPhysicalIbmResult ? copy.ibmNoiseNote : copy.noiseNote}
                    </p>
                  )}
                </div>
              )
            ) : (
              <div className="space-y-3">
                <div>
                  <div className="text-[11px] font-mono font-semibold text-slate-500 mb-1">
                    POST /api/quantum/execute
                  </div>
                  <pre className="font-mono text-[11px] bg-slate-900 text-slate-100 rounded-lg p-3 overflow-x-auto max-h-40">
                    <code>{requestPreview}</code>
                  </pre>
                </div>

                {lastResult && (
                  <div>
                    <div className="text-[11px] font-mono font-semibold text-slate-500 mb-1">
                      HTTP 200 Response JSON
                    </div>
                    <pre className="font-mono text-[11px] bg-slate-900 text-emerald-300 rounded-lg p-3 overflow-x-auto max-h-48">
                      <code>{JSON.stringify(lastResult, null, 2)}</code>
                    </pre>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
