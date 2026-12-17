import {
  appendUnitaryInverse,
  exportCircuitToQasm,
  simulateCircuit,
  type BackendExecutionResponse,
  type BackendProfile,
  type CircuitGate,
  type GateType,
} from './quantumEngine';

export interface GateSpec {
  gate:
    | 'H'
    | 'X'
    | 'Y'
    | 'Z'
    | 'S'
    | 'SDG'
    | 'T'
    | 'TDG'
    | 'RX'
    | 'RY'
    | 'RZ'
    | 'CX'
    | 'CZ'
    | 'SWAP'
    | 'CCX'
    | 'MEASURE'
    | string;
  targets: number[];
  controls?: number[];
  params?: {
    angle?: string | number;
  };
  step?: number;
}

export interface ExpectedSpec {
  finalState: string;
  minProbability: number;
  phaseDeg?: number;
  qasmIncludes?: string[];
  backendTopState?: string;
}

export interface QuantumTestCase {
  id: string;
  name: string;
  gates: GateSpec[];
  runInverse: boolean;
  expected: ExpectedSpec;
}

export interface TestSuitePayload {
  suiteName: string;
  qubits: number;
  defaultBackend?: {
    enabled?: boolean;
    shots?: number;
    backendProfile?: BackendProfile;
    bridgeUrl?: string;
  };
  tests: QuantumTestCase[];
}

export interface StateSnapshot {
  basis: string;
  probability: number;
  phaseDeg: number;
}

export interface StatevectorAmplitude {
  basis: string;
  probability: number;
  real: number;
  imag: number;
  phaseDeg: number;
}

export interface BackendSummary {
  jobId?: string;
  status?: string;
  counts?: Record<string, number>;
  topState?: string;
  topProbability?: number;
  executionTimeMs?: number;
  raw?: BackendExecutionResponse;
}

export interface TestCaseReport {
  id: string;
  name: string;
  passed: boolean;
  reasons: string[];
  numQubits: number;
  runInverse: boolean;
  snapshot: StateSnapshot;
  statevector: StatevectorAmplitude[];
  gatesBeforeInverse: GateSpec[];
  gatesAfterInverse: CircuitGate[];
  circuitGates: CircuitGate[];
  qasm: string;
  backend?: BackendSummary;
  durationMs: number;
}

export interface AiFailureAnalysisResult {
  testId: string;
  summary: string;
  suspectedCauses: string[];
  qasmOrInverseFixes: string[];
  error?: string;
}

export interface AutopilotPresetSuite {
  id: string;
  labelId: string;
  labelEn: string;
  descId: string;
  descEn: string;
  payload: TestSuitePayload;
}

export interface CircuitViewSyncPayload {
  numQubits: number;
  gates: CircuitGate[];
  activeStep: number;
  backendResult?: BackendExecutionResponse | null;
}

export interface CircuitEngineAdapter {
  reset(qubits: number): void;
  applyGates(gates: GateSpec[]): void;
  applyInverseU(): void;
  getFinalSnapshot(): StateSnapshot;
  getStatevectorAmplitudes(): StatevectorAmplitude[];
  getCurrentGates(): CircuitGate[];
  getNumQubits(): number;
  exportOpenQASM2(): string;
}

export function parseGateAngle(raw?: string | number): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw;
  }
  if (typeof raw !== 'string') {
    return Math.PI / 2;
  }
  const clean = raw.trim().toLowerCase().replace(/\s+/g, '');
  if (clean === 'pi') return Math.PI;
  if (clean === '-pi') return -Math.PI;
  const fracPi = clean.match(/^(-?\d*\.?\d*)?\*?pi(?:\/(\d+\.?\d*))?$/);
  if (fracPi) {
    const multStr = fracPi[1];
    const mult =
      multStr === undefined || multStr === ''
        ? 1
        : multStr === '-'
          ? -1
          : parseFloat(multStr);
    const div = fracPi[2] ? parseFloat(fracPi[2]) : 1;
    return (mult * Math.PI) / div;
  }
  const num = parseFloat(clean);
  return Number.isFinite(num) ? num : Math.PI / 2;
}

function normalizePhaseDeg(rad: number): number {
  const deg = (rad * 180) / Math.PI;
  const rounded = Number(deg.toFixed(2));
  return Object.is(rounded, -0) ? 0 : rounded;
}

function angularDiffDeg(actual: number, expected: number): number {
  const diff = Math.abs(((actual - expected + 540) % 360) - 180);
  return diff;
}

function gateSpecToCircuitGate(
  spec: GateSpec,
  idx: number,
  numQubits: number
): CircuitGate {
  const normalizedType = spec.gate.trim().toLowerCase() as GateType;
  const rawStep = typeof spec.step === 'number' ? Math.max(0, spec.step - 1) : idx;
  const clampQ = (q: number) => Math.max(0, Math.min(numQubits - 1, q));

  let combinedTargets: number[];
  if (normalizedType === 'cx' || normalizedType === 'cz' || normalizedType === 'ccx') {
    const controls = (spec.controls ?? []).map(clampQ);
    const targets = (spec.targets ?? []).map(clampQ);
    combinedTargets = [...controls, ...targets];
    if (normalizedType === 'cx' || normalizedType === 'cz') {
      if (combinedTargets.length < 2) {
        combinedTargets = [0, Math.min(1, numQubits - 1)];
      }
    } else if (normalizedType === 'ccx' && combinedTargets.length < 3) {
      combinedTargets = [0, 1, Math.min(2, numQubits - 1)];
    }
  } else if (normalizedType === 'swap') {
    combinedTargets = (spec.targets ?? [0, 1]).slice(0, 2).map(clampQ);
  } else {
    combinedTargets = [clampQ(spec.targets?.[0] ?? 0)];
  }

  const isRotation =
    normalizedType === 'rx' || normalizedType === 'ry' || normalizedType === 'rz';

  return {
    id: `auto-${normalizedType}-${rawStep}-${idx}`,
    type: normalizedType,
    step: rawStep,
    targets: combinedTargets,
    ...(isRotation ? { angle: parseGateAngle(spec.params?.angle) } : {}),
  };
}

export function createKuantumLabEngineAdapter(
  onSyncView?: (sync: CircuitViewSyncPayload) => void
): CircuitEngineAdapter {
  let currentQubits = 2;
  let currentGates: CircuitGate[] = [];

  const getActiveStep = (gatesList: CircuitGate[]) => {
    if (gatesList.length === 0) return 0;
    return gatesList.reduce((m, g) => Math.max(m, g.step), 0) + 1;
  };

  return {
    reset(qubits: number) {
      currentQubits = Math.min(4, Math.max(1, Math.round(qubits)));
      currentGates = [];
      onSyncView?.({
        numQubits: currentQubits,
        gates: [],
        activeStep: 0,
        backendResult: null,
      });
    },

    applyGates(gates: GateSpec[]) {
      const converted = gates.map((g, idx) =>
        gateSpecToCircuitGate(g, idx, currentQubits)
      );
      currentGates = converted;
      onSyncView?.({
        numQubits: currentQubits,
        gates: converted,
        activeStep: getActiveStep(converted),
      });
    },

    applyInverseU() {
      const reversed = appendUnitaryInverse(currentGates);
      currentGates = reversed;
      onSyncView?.({
        numQubits: currentQubits,
        gates: reversed,
        activeStep: getActiveStep(reversed),
      });
    },

    getFinalSnapshot(): StateSnapshot {
      const maxStep = currentGates.reduce((m, g) => Math.max(m, g.step), -1);
      const sim = simulateCircuit(currentQubits, currentGates, Math.max(6, maxStep + 1), 'id');
      const basisStates = sim.finalState.basisStates;
      if (basisStates.length === 0) {
        return { basis: '0'.repeat(currentQubits), probability: 0, phaseDeg: 0 };
      }
      const sorted = [...basisStates].sort((a, b) => b.probability - a.probability);
      const top = sorted[0];
      return {
        basis: top.ket,
        probability: Number(top.probability.toFixed(6)),
        phaseDeg: normalizePhaseDeg(top.phaseRad),
      };
    },

    getStatevectorAmplitudes(): StatevectorAmplitude[] {
      const maxStep = currentGates.reduce((m, g) => Math.max(m, g.step), -1);
      const sim = simulateCircuit(currentQubits, currentGates, Math.max(6, maxStep + 1), 'id');
      return sim.finalState.basisStates.map((b) => ({
        basis: b.ket,
        probability: Number(b.probability.toFixed(6)),
        real: Number(b.amplitude.re.toFixed(6)),
        imag: Number(b.amplitude.im.toFixed(6)),
        phaseDeg: normalizePhaseDeg(b.phaseRad),
      }));
    },

    getCurrentGates(): CircuitGate[] {
      return [...currentGates];
    },

    getNumQubits(): number {
      return currentQubits;
    },

    exportOpenQASM2(): string {
      return exportCircuitToQasm(currentQubits, currentGates);
    },
  };
}

export interface AutopilotRunOptions {
  apiBaseUrl?: string;
  executePath?: string;
  defaultShots?: number;
  backendProfile?: BackendProfile;
  bridgeUrl?: string;
  lang?: 'id' | 'en';
  onProgress?: (msg: string) => void;
  onSyncBackendResult?: (result: BackendExecutionResponse) => void;
}

async function executeOpenQasmViaRestApi(
  qasm: string,
  shots: number,
  options: AutopilotRunOptions
): Promise<BackendSummary> {
  const baseUrl = (options.apiBaseUrl ?? '').replace(/\/+$/, '');
  const path = options.executePath ?? '/api/quantum/execute';
  const profile = options.backendProfile ?? 'node-ideal-sim';

  const response = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      qasm,
      shots,
      backendProfile: profile,
      ...(profile === 'external-qiskit-bridge'
        ? { bridgeUrl: options.bridgeUrl ?? 'http://127.0.0.1:8000/execute' }
        : {}),
    }),
  });

  const data = (await response.json().catch(() => null)) as BackendExecutionResponse | null;
  if (!response.ok || !data) {
    throw new Error(
      `REST API HTTP ${response.status}${data?.error ? `: ${data.error}` : ''}`
    );
  }
  if (data.status === 'ERROR') {
    throw new Error(data.error ?? 'Backend execution returned ERROR status.');
  }

  options.onSyncBackendResult?.(data);

  const rawCounts = data.counts ?? {};
  const normalizedCounts: Record<string, number> = {};
  for (const [k, v] of Object.entries(rawCounts)) {
    const cleanKey = k.replace(/[|\s⟩]/g, '');
    normalizedCounts[cleanKey] = (normalizedCounts[cleanKey] ?? 0) + Number(v || 0);
  }

  const entries = Object.entries(normalizedCounts).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((sum, [, c]) => sum + c, 0) || 1;
  const topState = entries[0]?.[0];
  const topProbability = entries[0] ? Number((entries[0][1] / total).toFixed(4)) : undefined;

  return {
    jobId: data.jobId,
    status: data.status,
    counts: normalizedCounts,
    topState,
    topProbability,
    executionTimeMs: data.executionTimeMs,
    raw: data,
  };
}

export async function runSingleAutopilotTest(
  suite: TestSuitePayload,
  testCase: QuantumTestCase,
  engine: CircuitEngineAdapter,
  options: AutopilotRunOptions = {}
): Promise<TestCaseReport> {
  const t0 = performance.now();
  const reasons: string[] = [];
  const log = options.onProgress ?? (() => {});
  const lang = options.lang ?? 'id';

  log(`[${testCase.id}] Reset (${suite.qubits} qubits)...`);
  engine.reset(suite.qubits);

  const orderedGates = [...testCase.gates].sort((a, b) => (a.step ?? 0) - (b.step ?? 0));
  log(`[${testCase.id}] Apply ${orderedGates.length} initial gates...`);
  engine.applyGates(orderedGates);

  if (testCase.runInverse) {
    log(`[${testCase.id}] Apply Test Reversible (U†)...`);
    engine.applyInverseU();
  }

  const snapshot = engine.getFinalSnapshot();
  const statevector = engine.getStatevectorAmplitudes();
  const circuitGates = engine.getCurrentGates();
  const qasm = engine.exportOpenQASM2();

  // 1. Check target basis & probability
  if (snapshot.basis !== testCase.expected.finalState) {
    reasons.push(
      lang === 'en'
        ? `Final basis |${snapshot.basis}⟩ does not match expected |${testCase.expected.finalState}⟩`
        : `Basis akhir |${snapshot.basis}⟩ tidak sesuai ekspektasi |${testCase.expected.finalState}⟩`
    );
  }

  const targetEntry = statevector.find((s) => s.basis === testCase.expected.finalState);
  const actualTargetProb = targetEntry?.probability ?? snapshot.probability;
  if (actualTargetProb < testCase.expected.minProbability) {
    reasons.push(
      lang === 'en'
        ? `Target |${testCase.expected.finalState}⟩ probability ${(actualTargetProb * 100).toFixed(2)}% is below ${(testCase.expected.minProbability * 100).toFixed(2)}%`
        : `Probabilitas |${testCase.expected.finalState}⟩ sebesar ${(actualTargetProb * 100).toFixed(2)}% di bawah ambang ${(testCase.expected.minProbability * 100).toFixed(2)}%`
    );
  }

  // 2. Check phase
  if (typeof testCase.expected.phaseDeg === 'number') {
    const actualPhase = targetEntry ? targetEntry.phaseDeg : snapshot.phaseDeg;
    const diffPhase = angularDiffDeg(actualPhase, testCase.expected.phaseDeg);
    if (diffPhase > 0.25) {
      reasons.push(
        lang === 'en'
          ? `Phase ${actualPhase}° does not match target ${testCase.expected.phaseDeg}°`
          : `Fase ${actualPhase}° tidak sesuai target ${testCase.expected.phaseDeg}°`
      );
    }
  }

  // 3. Check OpenQASM 2.0 snippets
  for (const snippet of testCase.expected.qasmIncludes ?? []) {
    if (!qasm.includes(snippet)) {
      reasons.push(
        lang === 'en'
          ? `OpenQASM 2.0 missing required instruction: "${snippet}"`
          : `OpenQASM 2.0 tidak memuat instruksi wajib: "${snippet}"`
      );
    }
  }

  // 4. Execute REST API backend if enabled
  let backend: BackendSummary | undefined;
  const backendEnabled = suite.defaultBackend?.enabled ?? true;
  if (backendEnabled) {
    const shots = suite.defaultBackend?.shots ?? options.defaultShots ?? 1024;
    log(`[${testCase.id}] Execute OpenQASM via REST API (${shots} shots)...`);
    try {
      backend = await executeOpenQasmViaRestApi(qasm, shots, {
        ...options,
        backendProfile: suite.defaultBackend?.backendProfile ?? options.backendProfile,
        bridgeUrl: suite.defaultBackend?.bridgeUrl ?? options.bridgeUrl,
      });
      if (
        testCase.expected.backendTopState &&
        backend.topState !== testCase.expected.backendTopState
      ) {
        reasons.push(
          lang === 'en'
            ? `Backend top state |${backend.topState ?? '-'}⟩ does not match |${testCase.expected.backendTopState}⟩`
            : `Backend top state |${backend.topState ?? '-'}⟩ tidak sesuai |${testCase.expected.backendTopState}⟩`
        );
      }
    } catch (err) {
      reasons.push(
        lang === 'en'
          ? `REST API execution failed: ${err instanceof Error ? err.message : String(err)}`
          : `Gagal eksekusi REST API: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  return {
    id: testCase.id,
    name: testCase.name,
    passed: reasons.length === 0,
    reasons,
    numQubits: engine.getNumQubits(),
    runInverse: testCase.runInverse,
    snapshot,
    statevector,
    gatesBeforeInverse: orderedGates,
    gatesAfterInverse: circuitGates,
    circuitGates,
    qasm,
    backend,
    durationMs: Number((performance.now() - t0).toFixed(1)),
  };
}

export async function runAutopilotSuite(
  rawJsonOrPayload: string | TestSuitePayload,
  engine: CircuitEngineAdapter,
  options: AutopilotRunOptions = {}
): Promise<TestCaseReport[]> {
  const suite: TestSuitePayload =
    typeof rawJsonOrPayload === 'string'
      ? (JSON.parse(rawJsonOrPayload) as TestSuitePayload)
      : rawJsonOrPayload;

  if (!suite || !Array.isArray(suite.tests) || suite.tests.length === 0) {
    throw new Error(
      options.lang === 'en'
        ? 'Test suite JSON must include a non-empty "tests" array.'
        : 'JSON test suite wajib memiliki array "tests" yang tidak kosong.'
    );
  }

  const reports: TestCaseReport[] = [];
  for (const testCase of suite.tests) {
    const report = await runSingleAutopilotTest(suite, testCase, engine, options);
    reports.push(report);
    options.onProgress?.(
      `[${report.id}] ${report.passed ? 'PASS' : 'FAIL'}${
        report.reasons.length ? ' -> ' + report.reasons.join('; ') : ''
      }`
    );
  }

  return reports;
}

export async function analyzeFailedAutopilotTests(
  reports: TestCaseReport[],
  options: {
    apiBaseUrl?: string;
    lang?: 'id' | 'en';
    onAnalysis?: (result: AiFailureAnalysisResult) => void;
  } = {}
): Promise<AiFailureAnalysisResult[]> {
  const failedReports = reports.filter((item) => !item.passed);
  const results: AiFailureAnalysisResult[] = [];
  const baseUrl = (options.apiBaseUrl ?? '').replace(/\/+$/, '');
  const lang = options.lang ?? 'id';

  for (const failed of failedReports) {
    const diagnosticPayload = {
      testId: failed.id,
      testName: failed.name,
      reasons: failed.reasons,
      finalSnapshot: failed.snapshot,
      statevector: failed.statevector,
      gatesBeforeInverse: failed.gatesBeforeInverse,
      gatesAfterInverse: failed.gatesAfterInverse.map((g) => ({
        gate: g.type.toUpperCase(),
        targets: g.targets,
        step: g.step + 1,
        ...(g.angle !== undefined ? { angleRad: Number(g.angle.toFixed(4)) } : {}),
      })),
      openQasm2: failed.qasm,
      backend: failed.backend
        ? {
            jobId: failed.backend.jobId,
            status: failed.backend.status,
            counts: failed.backend.counts,
            topState: failed.backend.topState,
            topProbability: failed.backend.topProbability,
          }
        : undefined,
    };

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 55000);
      const response = await fetch(`${baseUrl}/api/ai/analyze-failure`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          lang,
          context: 'KuantumLab Autopilot U† & OpenQASM 2.0 Verification',
          focusChecks: [
            'reverse gate order on Test Reversible (U†)',
            'adjoint gates & negative rotation angles (sdg, tdg, rx(-theta), rz(-theta))',
            'global or relative phase residual (target 0°)',
            'little-endian bit order |q[1]q[0]⟩ and OpenQASM 2.0 backend sync',
          ],
          failureReport: diagnosticPayload,
        }),
      });
      clearTimeout(timer);

      const rawText = await response.text();
      let data: {
        summary?: string;
        suspectedCauses?: string[];
        qasmOrInverseFixes?: string[];
        error?: string;
      } | null = null;
      try {
        data = JSON.parse(rawText);
      } catch {
        data = null;
      }

      if (!response.ok || !data) {
        const errRes: AiFailureAnalysisResult = {
          testId: failed.id,
          summary:
            data?.error ??
            (rawText && rawText.length < 300 ? rawText : undefined) ??
            (lang === 'en'
              ? `AI diagnostic request failed (HTTP ${response.status}).`
              : `Permintaan diagnostik AI gagal (HTTP ${response.status}).`),
          suspectedCauses: failed.reasons,
          qasmOrInverseFixes: [],
          error: data?.error ?? `HTTP ${response.status}`,
        };
        results.push(errRes);
        options.onAnalysis?.(errRes);
        continue;
      }

      const analysis: AiFailureAnalysisResult = {
        testId: failed.id,
        summary: data.summary ?? (lang === 'en' ? 'Analysis completed.' : 'Analisis selesai.'),
        suspectedCauses: data.suspectedCauses ?? [],
        qasmOrInverseFixes: data.qasmOrInverseFixes ?? [],
      };
      results.push(analysis);
      options.onAnalysis?.(analysis);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      const errRes: AiFailureAnalysisResult = {
        testId: failed.id,
        summary:
          lang === 'en'
            ? `Failed to reach AI diagnostic server: ${errMsg}`
            : `Gagal menghubungi server diagnostik AI: ${errMsg}`,
        suspectedCauses: failed.reasons,
        qasmOrInverseFixes: [],
        error: errMsg,
      };
      results.push(errRes);
      options.onAnalysis?.(errRes);
    }
  }

  return results;
}

export async function generateTestSuiteWithAI(
  prompt: string,
  options: {
    lang?: 'id' | 'en';
    defaultBackendEnabled?: boolean;
    shots?: number;
  } = {}
): Promise<TestSuitePayload> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 55000);
  try {
    const response = await fetch('/api/ai/parse-test-suite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        prompt,
        lang: options.lang ?? 'id',
        defaultBackendEnabled: options.defaultBackendEnabled ?? true,
        shots: options.shots ?? 1024,
      }),
    });

    const rawText = await response.text();
    let data: { suite?: TestSuitePayload; error?: string } | null = null;
    try {
      data = JSON.parse(rawText);
    } catch {
      data = null;
    }

    if (!response.ok || !data?.suite) {
      throw new Error(
        data?.error ??
          (rawText && rawText.length < 300 ? rawText : undefined) ??
          (options.lang === 'en'
            ? `Failed to generate test suite (HTTP ${response.status}).`
            : `Gagal menyusun skenario tes dengan AI (HTTP ${response.status}).`)
      );
    }

    return data.suite;
  } finally {
    clearTimeout(timer);
  }
}

export const AUTOPILOT_PRESET_SUITES: AutopilotPresetSuite[] = [
  {
    id: 'verifikasi-u-dag',
    labelId: 'Tes A, Bonus, B & C (U† Lengkap)',
    labelEn: 'Tests A, Bonus, B & C (Full U†)',
    descId:
      'Suite verifikasi utama: Tes A (H·S·T + U†), Tes Bonus (X q[0] → |01⟩), Tes B (RX & RZ rotasi), dan Tes C (2-qubit entangled non-palindromik + U†).',
    descEn:
      'Primary verification suite: Test A (H·S·T + U†), Test Bonus (X q[0] → |01⟩), Test B (RX & RZ rotations), and Test C (non-palindromic 2-qubit entangled + U†).',
    payload: {
      suiteName: 'KuantumLab Reversibility & OpenQASM Verification',
      qubits: 2,
      defaultBackend: {
        enabled: true,
        shots: 1024,
        backendProfile: 'node-ideal-sim',
      },
      tests: [
        {
          id: 'TEST_A',
          name: 'Tes A: H, S, T pada q[0] lalu U†',
          gates: [
            { gate: 'H', targets: [0], step: 1 },
            { gate: 'S', targets: [0], step: 2 },
            { gate: 'T', targets: [0], step: 3 },
          ],
          runInverse: true,
          expected: {
            finalState: '00',
            minProbability: 0.999,
            phaseDeg: 0,
            qasmIncludes: ['tdg q[0];', 'sdg q[0];'],
            backendTopState: '00',
          },
        },
        {
          id: 'TEST_BONUS',
          name: 'Tes Bonus: X saja pada q[0] (little-endian & backend)',
          gates: [{ gate: 'X', targets: [0], step: 1 }],
          runInverse: false,
          expected: {
            finalState: '01',
            minProbability: 0.999,
            phaseDeg: 0,
            qasmIncludes: ['x q[0];'],
            backendTopState: '01',
          },
        },
        {
          id: 'TEST_B_RX',
          name: 'Tes B1: RX(pi/2) pada q[0] lalu U†',
          gates: [
            { gate: 'RX', targets: [0], params: { angle: 'pi/2' }, step: 1 },
          ],
          runInverse: true,
          expected: {
            finalState: '00',
            minProbability: 0.999,
            phaseDeg: 0,
            qasmIncludes: ['rx(-pi/2) q[0];'],
            backendTopState: '00',
          },
        },
        {
          id: 'TEST_B_RZ',
          name: 'Tes B2: H lalu RZ(pi/2) pada q[0] lalu U†',
          gates: [
            { gate: 'H', targets: [0], step: 1 },
            { gate: 'RZ', targets: [0], params: { angle: 'pi/2' }, step: 2 },
          ],
          runInverse: true,
          expected: {
            finalState: '00',
            minProbability: 0.999,
            phaseDeg: 0,
            qasmIncludes: ['rz(-pi/2) q[0];'],
            backendTopState: '00',
          },
        },
        {
          id: 'TEST_C',
          name: 'Tes C: H q[0], T q[0], CX q[0]->q[1], S q[1], RX q[0] lalu U†',
          gates: [
            { gate: 'H', targets: [0], step: 1 },
            { gate: 'T', targets: [0], step: 2 },
            { gate: 'CX', controls: [0], targets: [1], step: 3 },
            { gate: 'S', targets: [1], step: 4 },
            { gate: 'RX', targets: [0], params: { angle: 'pi/2' }, step: 5 },
          ],
          runInverse: true,
          expected: {
            finalState: '00',
            minProbability: 0.999,
            phaseDeg: 0,
            qasmIncludes: ['rx(-pi/2) q[0];', 'sdg q[1];', 'tdg q[0];'],
            backendTopState: '00',
          },
        },
      ],
    },
  },
  {
    id: 'bell-grover-suite',
    labelId: 'Bell State, Interferensi & Grover',
    labelEn: 'Bell State, Interference & Grover',
    descId:
      'Menguji interferensi H-Z-H (|01⟩), Grover 2-Qubit mencari |11⟩ (100%), serta pembalikan Grover U† kembali ke |00⟩.',
    descEn:
      'Verifies H-Z-H interference (|01⟩), 2-qubit Grover finding |11⟩ (100%), and Grover U† reversal back to |00⟩.',
    payload: {
      suiteName: 'Algorithm Verification: Interference & Grover',
      qubits: 2,
      defaultBackend: {
        enabled: true,
        shots: 1024,
        backendProfile: 'node-ideal-sim',
      },
      tests: [
        {
          id: 'INTERFERENCE_HZH',
          name: 'Interferensi Kuantum H → Z → H pada q[0]',
          gates: [
            { gate: 'H', targets: [0], step: 1 },
            { gate: 'Z', targets: [0], step: 2 },
            { gate: 'H', targets: [0], step: 3 },
          ],
          runInverse: false,
          expected: {
            finalState: '01',
            minProbability: 0.999,
            phaseDeg: 0,
            qasmIncludes: ['z q[0];'],
            backendTopState: '01',
          },
        },
        {
          id: 'GROVER_SEARCH',
          name: "Grover's Search 2-Qubit menemukan |11⟩",
          gates: [
            { gate: 'H', targets: [0], step: 1 },
            { gate: 'H', targets: [1], step: 1 },
            { gate: 'CZ', controls: [0], targets: [1], step: 2 },
            { gate: 'H', targets: [0], step: 3 },
            { gate: 'H', targets: [1], step: 3 },
            { gate: 'X', targets: [0], step: 4 },
            { gate: 'X', targets: [1], step: 4 },
            { gate: 'CZ', controls: [0], targets: [1], step: 5 },
            { gate: 'X', targets: [0], step: 6 },
            { gate: 'X', targets: [1], step: 6 },
            { gate: 'H', targets: [0], step: 7 },
            { gate: 'H', targets: [1], step: 7 },
          ],
          runInverse: false,
          expected: {
            finalState: '11',
            minProbability: 0.999,
            backendTopState: '11',
          },
        },
        {
          id: 'GROVER_REVERSIBLE',
          name: "Grover's Search 2-Qubit + U† kembali ke |00⟩",
          gates: [
            { gate: 'H', targets: [0], step: 1 },
            { gate: 'H', targets: [1], step: 1 },
            { gate: 'CZ', controls: [0], targets: [1], step: 2 },
            { gate: 'H', targets: [0], step: 3 },
            { gate: 'H', targets: [1], step: 3 },
            { gate: 'X', targets: [0], step: 4 },
            { gate: 'X', targets: [1], step: 4 },
            { gate: 'CZ', controls: [0], targets: [1], step: 5 },
            { gate: 'X', targets: [0], step: 6 },
            { gate: 'X', targets: [1], step: 6 },
            { gate: 'H', targets: [0], step: 7 },
            { gate: 'H', targets: [1], step: 7 },
          ],
          runInverse: true,
          expected: {
            finalState: '00',
            minProbability: 0.999,
            phaseDeg: 0,
            backendTopState: '00',
          },
        },
      ],
    },
  },
  {
    id: 'demo-fail-diagnostic',
    labelId: 'Simulasi FAIL (Uji AI Diagnostik)',
    labelEn: 'Simulated FAIL (Test AI Diagnostics)',
    descId:
      'Skenario kontrol untuk menguji deteksi FAIL + analisis AI otomatis (mis. lupa mengaktifkan U† atau ekspektasi endian terbalik |10⟩ vs |01⟩).',
    descEn:
      'Control scenario to verify FAIL detection + automatic AI diagnosis (missing U† inverse and swapped endianness expectation).',
    payload: {
      suiteName: 'AI Diagnostic Verification Suite',
      qubits: 2,
      defaultBackend: {
        enabled: true,
        shots: 1024,
        backendProfile: 'node-ideal-sim',
      },
      tests: [
        {
          id: 'PASS_CONTROL',
          name: 'Kontrol PASS: Bell State H + CX + U†',
          gates: [
            { gate: 'H', targets: [0], step: 1 },
            { gate: 'CX', controls: [0], targets: [1], step: 2 },
          ],
          runInverse: true,
          expected: {
            finalState: '00',
            minProbability: 0.999,
            phaseDeg: 0,
          },
        },
        {
          id: 'FAIL_MISSING_INVERSE',
          name: 'Simulasi FAIL: H → T → CX tanpa U† (ekspektasi |00⟩)',
          gates: [
            { gate: 'H', targets: [0], step: 1 },
            { gate: 'T', targets: [0], step: 2 },
            { gate: 'CX', controls: [0], targets: [1], step: 3 },
          ],
          runInverse: false,
          expected: {
            finalState: '00',
            minProbability: 0.999,
            phaseDeg: 0,
            qasmIncludes: ['tdg q[0];'],
          },
        },
      ],
    },
  },
];
