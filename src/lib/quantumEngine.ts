export type SingleGateType = 'h' | 'x' | 'y' | 'z' | 's' | 'sdg' | 't' | 'tdg' | 'rx' | 'ry' | 'rz' | 'measure';
export type MultiGateType = 'cx' | 'cz' | 'swap' | 'ccx';
export type GateType = SingleGateType | MultiGateType;

export interface CircuitGate {
  id: string;
  type: GateType;
  step: number;
  targets: number[]; // For cx/cz: [control, target]; for swap: [qA, qB]; for single: [q]
  angle?: number; // Radians for rx, ry, rz
}

export interface Complex {
  re: number;
  im: number;
}

export interface BlochVector {
  qubit: number;
  x: number;
  y: number;
  z: number;
  purity: number; // Tr(rho^2), 1.0 = pure state, 0.5 = maximally entangled
  probOne: number;
  entropy: number; // Von Neumann entanglement entropy in bits (0..1)
}

export interface BasisState {
  index: number;
  ket: string; // e.g. "00", "11" in little-endian q[n-1]...q[0]
  amplitude: Complex;
  probability: number; // 0..1
  phaseRad: number; // -pi..pi
}

export interface StepSnapshot {
  stepIndex: number; // 0 = initial |0...0>, k = after column k-1
  label: string;
  description: string;
  statevector: Complex[];
  basisStates: BasisState[];
  blochVectors: BlochVector[];
  entanglementBits: number;
}

export interface CircuitSimulation {
  numQubits: number;
  numSteps: number;
  snapshots: StepSnapshot[];
  finalState: StepSnapshot;
  hasMeasurements: boolean;
}

export interface PresetCircuit {
  id: string;
  name: string;
  subtitle: string;
  numQubits: number;
  gates: CircuitGate[];
}

export type BackendProfile =
  | 'node-ideal-sim'
  | 'simulated-superconducting-qpu'
  | 'external-qiskit-bridge';

export interface BackendExecutionResponse {
  jobId: string;
  status: 'COMPLETED' | 'QUEUED' | 'ERROR';
  backendProfile: BackendProfile;
  backendLabel: string;
  executionTimeMs: number;
  numQubits: number;
  shots: number;
  qasmSent: string;
  counts: Record<string, number>;
  probabilities: Record<string, number>;
  marginalQubitProbOne: number[];
  statevector: { ket: string; re: number; im: number; probability: number }[];
  noiseApplied: boolean;
  bridgeTarget?: string;
  message?: string;
  error?: string;
}

const SQRT1_2 = Math.SQRT1_2;

function cAdd(a: Complex, b: Complex): Complex {
  return { re: a.re + b.re, im: a.im + b.im };
}

function cMul(a: Complex, b: Complex): Complex {
  return {
    re: a.re * b.re - a.im * b.im,
    im: a.re * b.im + a.im * b.re,
  };
}

function cConj(a: Complex): Complex {
  return { re: a.re, im: -a.im };
}

function cAbs2(a: Complex): number {
  return a.re * a.re + a.im * a.im;
}

function cleanFloat(n: number): number {
  return Math.abs(n) < 1e-10 ? 0 : n;
}

type Matrix2x2 = [[Complex, Complex], [Complex, Complex]];

function getSingleQubitMatrix(type: SingleGateType, angle = Math.PI / 2): Matrix2x2 {
  switch (type) {
    case 'h':
      return [
        [{ re: SQRT1_2, im: 0 }, { re: SQRT1_2, im: 0 }],
        [{ re: SQRT1_2, im: 0 }, { re: -SQRT1_2, im: 0 }],
      ];
    case 'x':
      return [
        [{ re: 0, im: 0 }, { re: 1, im: 0 }],
        [{ re: 1, im: 0 }, { re: 0, im: 0 }],
      ];
    case 'y':
      return [
        [{ re: 0, im: 0 }, { re: 0, im: -1 }],
        [{ re: 0, im: 1 }, { re: 0, im: 0 }],
      ];
    case 'z':
      return [
        [{ re: 1, im: 0 }, { re: 0, im: 0 }],
        [{ re: 0, im: 0 }, { re: -1, im: 0 }],
      ];
    case 's':
      return [
        [{ re: 1, im: 0 }, { re: 0, im: 0 }],
        [{ re: 0, im: 0 }, { re: 0, im: 1 }],
      ];
    case 'sdg':
      return [
        [{ re: 1, im: 0 }, { re: 0, im: 0 }],
        [{ re: 0, im: 0 }, { re: 0, im: -1 }],
      ];
    case 't':
      return [
        [{ re: 1, im: 0 }, { re: 0, im: 0 }],
        [{ re: 0, im: 0 }, { re: SQRT1_2, im: SQRT1_2 }],
      ];
    case 'tdg':
      return [
        [{ re: 1, im: 0 }, { re: 0, im: 0 }],
        [{ re: 0, im: 0 }, { re: SQRT1_2, im: -SQRT1_2 }],
      ];
    case 'rx': {
      const c = Math.cos(angle / 2);
      const s = Math.sin(angle / 2);
      return [
        [{ re: c, im: 0 }, { re: 0, im: -s }],
        [{ re: 0, im: -s }, { re: c, im: 0 }],
      ];
    }
    case 'ry': {
      const c = Math.cos(angle / 2);
      const s = Math.sin(angle / 2);
      return [
        [{ re: c, im: 0 }, { re: -s, im: 0 }],
        [{ re: s, im: 0 }, { re: c, im: 0 }],
      ];
    }
    case 'rz': {
      const c = Math.cos(angle / 2);
      const s = Math.sin(angle / 2);
      return [
        [{ re: c, im: -s }, { re: 0, im: 0 }],
        [{ re: 0, im: 0 }, { re: c, im: s }],
      ];
    }
    case 'measure':
    default:
      return [
        [{ re: 1, im: 0 }, { re: 0, im: 0 }],
        [{ re: 0, im: 0 }, { re: 1, im: 0 }],
      ];
  }
}

function applySingleGate(state: Complex[], numQubits: number, target: number, mat: Matrix2x2): Complex[] {
  const dim = 1 << numQubits;
  const bit = 1 << target;
  const next: Complex[] = new Array(dim);

  for (let i = 0; i < dim; i++) {
    if ((i & bit) === 0) {
      const i0 = i;
      const i1 = i | bit;
      const a0 = state[i0];
      const a1 = state[i1];
      next[i0] = cAdd(cMul(mat[0][0], a0), cMul(mat[0][1], a1));
      next[i1] = cAdd(cMul(mat[1][0], a0), cMul(mat[1][1], a1));
    }
  }
  return next;
}

function applyCX(state: Complex[], numQubits: number, control: number, target: number): Complex[] {
  const dim = 1 << numQubits;
  const cBit = 1 << control;
  const tBit = 1 << target;
  const next = state.map((c) => ({ ...c }));

  for (let i = 0; i < dim; i++) {
    if ((i & cBit) !== 0 && (i & tBit) === 0) {
      const j = i | tBit;
      const tmp = next[i];
      next[i] = next[j];
      next[j] = tmp;
    }
  }
  return next;
}

function applyCZ(state: Complex[], numQubits: number, control: number, target: number): Complex[] {
  const dim = 1 << numQubits;
  const cBit = 1 << control;
  const tBit = 1 << target;
  return state.map((amp, i) =>
    (i & cBit) !== 0 && (i & tBit) !== 0 ? { re: -amp.re, im: -amp.im } : { ...amp }
  );
}

function applySwap(state: Complex[], numQubits: number, qA: number, qB: number): Complex[] {
  const dim = 1 << numQubits;
  const bitA = 1 << qA;
  const bitB = 1 << qB;
  const next = state.map((c) => ({ ...c }));

  for (let i = 0; i < dim; i++) {
    const hasA = (i & bitA) !== 0;
    const hasB = (i & bitB) !== 0;
    if (!hasA && hasB) {
      const j = (i | bitA) & ~bitB;
      const tmp = next[i];
      next[i] = next[j];
      next[j] = tmp;
    }
  }
  return next;
}

function applyCCX(
  state: Complex[],
  numQubits: number,
  c1: number,
  c2: number,
  target: number
): Complex[] {
  const dim = 1 << numQubits;
  const bit1 = 1 << c1;
  const bit2 = 1 << c2;
  const tBit = 1 << target;
  const next = state.map((c) => ({ ...c }));

  for (let i = 0; i < dim; i++) {
    if ((i & bit1) !== 0 && (i & bit2) !== 0 && (i & tBit) === 0) {
      const j = i | tBit;
      const tmp = next[i];
      next[i] = next[j];
      next[j] = tmp;
    }
  }
  return next;
}

export function formatKet(index: number, numQubits: number): string {
  return index.toString(2).padStart(numQubits, '0');
}

function computeBlochVectors(state: Complex[], numQubits: number): BlochVector[] {
  const dim = 1 << numQubits;
  const result: BlochVector[] = [];

  for (let q = 0; q < numQubits; q++) {
    const bit = 1 << q;
    let rho00 = 0;
    let rho11 = 0;
    let rho01: Complex = { re: 0, im: 0 };

    for (let i = 0; i < dim; i++) {
      if ((i & bit) === 0) {
        const i0 = i;
        const i1 = i | bit;
        const a0 = state[i0];
        const a1 = state[i1];
        rho00 += cAbs2(a0);
        rho11 += cAbs2(a1);
        rho01 = cAdd(rho01, cMul(a0, cConj(a1)));
      }
    }

    const x = cleanFloat(2 * rho01.re);
    const y = cleanFloat(-2 * rho01.im);
    const z = cleanFloat(rho00 - rho11);
    const r2 = Math.min(1, x * x + y * y + z * z);
    const purity = Math.min(1, Math.max(0.5, 0.5 * (1 + r2)));
    const r = Math.sqrt(r2);
    const eig1 = Math.min(1, Math.max(0, 0.5 * (1 + r)));
    const eig2 = Math.min(1, Math.max(0, 0.5 * (1 - r)));
    const entropy =
      (eig1 > 1e-10 ? -eig1 * Math.log2(eig1) : 0) +
      (eig2 > 1e-10 ? -eig2 * Math.log2(eig2) : 0);

    result.push({
      qubit: q,
      x,
      y,
      z,
      purity,
      probOne: Math.min(1, Math.max(0, rho11)),
      entropy: cleanFloat(entropy),
    });
  }

  return result;
}

function buildSnapshot(
  stepIndex: number,
  label: string,
  description: string,
  state: Complex[],
  numQubits: number
): StepSnapshot {
  const basisStates: BasisState[] = state.map((amp, idx) => {
    const re = cleanFloat(amp.re);
    const im = cleanFloat(amp.im);
    const probability = cleanFloat(re * re + im * im);
    const phaseRad = probability > 1e-10 ? Math.atan2(im, re) : 0;
    return {
      index: idx,
      ket: formatKet(idx, numQubits),
      amplitude: { re, im },
      probability,
      phaseRad,
    };
  });

  const blochVectors = computeBlochVectors(state, numQubits);
  const entanglementBits =
    numQubits > 1
      ? Math.max(...blochVectors.map((b) => b.entropy))
      : 0;

  return {
    stepIndex,
    label,
    description,
    statevector: state.map((c) => ({ re: cleanFloat(c.re), im: cleanFloat(c.im) })),
    basisStates,
    blochVectors,
    entanglementBits,
  };
}

function describeStepGates(gates: CircuitGate[], lang: 'id' | 'en' = 'id'): string {
  if (gates.length === 0) {
    return lang === 'en'
      ? 'No gates on this step (identity).'
      : 'Tidak ada gerbang pada langkah ini (identitas).';
  }
  return gates
    .map((g) => {
      if (lang === 'en') {
        if (g.type === 'h') return `Apply H on q[${g.targets[0]}]`;
        if (g.type === 'cx') return `CNOT control q[${g.targets[0]}] -> target q[${g.targets[1]}]`;
        if (g.type === 'ccx') {
          return `Toffoli (CCX) controls q[${g.targets[0]}], q[${g.targets[1]}] -> target q[${g.targets[2]}]`;
        }
        if (g.type === 'cz') return `CZ on q[${g.targets[0]}], q[${g.targets[1]}]`;
        if (g.type === 'swap') return `SWAP q[${g.targets[0]}] <-> q[${g.targets[1]}]`;
        if (g.type === 'measure') return `Measure q[${g.targets[0]}] -> c[${g.targets[0]}]`;
        if (g.type === 'sdg') return `Apply S† on q[${g.targets[0]}]`;
        if (g.type === 'tdg') return `Apply T† on q[${g.targets[0]}]`;
        return `${g.type.toUpperCase()} on q[${g.targets[0]}]`;
      }
      if (g.type === 'h') return `Terapkan H pada q[${g.targets[0]}]`;
      if (g.type === 'cx') return `CNOT kontrol q[${g.targets[0]}] -> target q[${g.targets[1]}]`;
      if (g.type === 'ccx') {
        return `Toffoli (CCX) kontrol q[${g.targets[0]}], q[${g.targets[1]}] -> target q[${g.targets[2]}]`;
      }
      if (g.type === 'cz') return `CZ pada q[${g.targets[0]}], q[${g.targets[1]}]`;
      if (g.type === 'swap') return `SWAP q[${g.targets[0]}] <-> q[${g.targets[1]}]`;
      if (g.type === 'measure') return `Ukur q[${g.targets[0]}] -> c[${g.targets[0]}]`;
      if (g.type === 'sdg') return `Terapkan S† pada q[${g.targets[0]}]`;
      if (g.type === 'tdg') return `Terapkan T† pada q[${g.targets[0]}]`;
      return `${g.type.toUpperCase()} pada q[${g.targets[0]}]`;
    })
    .join(' · ');
}

export function simulateCircuit(
  numQubits: number,
  gates: CircuitGate[],
  minSteps = 6,
  lang: 'id' | 'en' = 'id'
): CircuitSimulation {
  const maxStepInGates = gates.reduce((m, g) => Math.max(m, g.step), -1);
  const numSteps = Math.max(minSteps, maxStepInGates + 1);
  const dim = 1 << numQubits;

  let currentState: Complex[] = Array.from({ length: dim }, (_, i) => ({
    re: i === 0 ? 1 : 0,
    im: 0,
  }));

  const snapshots: StepSnapshot[] = [
    buildSnapshot(
      0,
      lang === 'en' ? 'Initial State' : 'Keadaan Awal',
      lang === 'en'
        ? `All ${numQubits} qubits initialized to basis |${'0'.repeat(numQubits)}⟩.`
        : `Semua ${numQubits} qubit diinisialisasi pada basis |${'0'.repeat(numQubits)}⟩.`,
      currentState,
      numQubits
    ),
  ];

  let activeStepCount = 0;
  let hasMeasurements = false;

  for (let step = 0; step < numSteps; step++) {
    const colGates = gates.filter((g) => g.step === step);
    if (colGates.length > 0) {
      activeStepCount = step + 1;
    }

    for (const gate of colGates) {
      if (gate.type === 'measure') {
        hasMeasurements = true;
        continue;
      }
      if (gate.type === 'cx') {
        if (gate.targets.length === 2 && gate.targets[0] !== gate.targets[1]) {
          currentState = applyCX(currentState, numQubits, gate.targets[0], gate.targets[1]);
        }
      } else if (gate.type === 'ccx') {
        if (gate.targets.length === 3 && new Set(gate.targets).size === 3) {
          currentState = applyCCX(
            currentState,
            numQubits,
            gate.targets[0],
            gate.targets[1],
            gate.targets[2]
          );
        }
      } else if (gate.type === 'cz') {
        if (gate.targets.length === 2 && gate.targets[0] !== gate.targets[1]) {
          currentState = applyCZ(currentState, numQubits, gate.targets[0], gate.targets[1]);
        }
      } else if (gate.type === 'swap') {
        if (gate.targets.length === 2 && gate.targets[0] !== gate.targets[1]) {
          currentState = applySwap(currentState, numQubits, gate.targets[0], gate.targets[1]);
        }
      } else {
        const mat = getSingleQubitMatrix(gate.type, gate.angle);
        currentState = applySingleGate(currentState, numQubits, gate.targets[0], mat);
      }
    }

    if (step <= maxStepInGates) {
      snapshots.push(
        buildSnapshot(
          step + 1,
          lang === 'en' ? `Step ${step + 1}` : `Langkah ${step + 1}`,
          describeStepGates(colGates, lang),
          currentState,
          numQubits
        )
      );
    }
  }

  return {
    numQubits,
    numSteps: Math.max(numSteps, activeStepCount),
    snapshots,
    finalState: snapshots[snapshots.length - 1],
    hasMeasurements,
  };
}

export function formatAngleForQasm(rad = Math.PI / 2): string {
  const ratio = rad / Math.PI;
  const common: [number, string][] = [
    [0.25, 'pi/4'],
    [-0.25, '-pi/4'],
    [1 / 3, 'pi/3'],
    [-1 / 3, '-pi/3'],
    [0.5, 'pi/2'],
    [-0.5, '-pi/2'],
    [1, 'pi'],
    [-1, '-pi'],
    [1.5, '3*pi/2'],
  ];
  for (const [val, label] of common) {
    if (Math.abs(ratio - val) < 1e-4) return label;
  }
  return rad.toFixed(4);
}

export function exportCircuitToQasm(numQubits: number, gates: CircuitGate[]): string {
  const sorted = [...gates].sort((a, b) => a.step - b.step || a.targets[0] - b.targets[0]);
  const measureGates = sorted.filter((g) => g.type === 'measure');
  const lines: string[] = [
    'OPENQASM 2.0;',
    'include "qelib1.inc";',
    `qreg q[${numQubits}];`,
    `creg c[${numQubits}];`,
    '',
  ];

  for (const g of sorted) {
    if (g.type === 'measure') continue;
    if (g.type === 'cx') {
      lines.push(`cx q[${g.targets[0]}], q[${g.targets[1]}];`);
    } else if (g.type === 'ccx') {
      lines.push(`ccx q[${g.targets[0]}], q[${g.targets[1]}], q[${g.targets[2]}];`);
    } else if (g.type === 'cz') {
      lines.push(`cz q[${g.targets[0]}], q[${g.targets[1]}];`);
    } else if (g.type === 'swap') {
      lines.push(`swap q[${g.targets[0]}], q[${g.targets[1]}];`);
    } else if (g.type === 'rx' || g.type === 'ry' || g.type === 'rz') {
      lines.push(`${g.type}(${formatAngleForQasm(g.angle)}) q[${g.targets[0]}];`);
    } else {
      lines.push(`${g.type} q[${g.targets[0]}];`);
    }
  }

  if (measureGates.length > 0) {
    lines.push('');
    for (const m of measureGates) {
      lines.push(`measure q[${m.targets[0]}] -> c[${m.targets[0]}];`);
    }
  } else {
    lines.push('');
    for (let i = 0; i < numQubits; i++) {
      lines.push(`measure q[${i}] -> c[${i}];`);
    }
  }

  return lines.join('\n');
}

export function exportCircuitToTypeScript(
  numQubits: number,
  gates: CircuitGate[],
  lang: 'id' | 'en' = 'id'
): string {
  const sorted = [...gates].sort((a, b) => a.step - b.step || a.targets[0] - b.targets[0]);
  const lines: string[] = [
    "import QuantumCircuit from 'quantum-circuit';",
    '',
    lang === 'en'
      ? `// 1. Initialize circuit with ${numQubits} qubits`
      : `// 1. Inisialisasi sirkuit dengan ${numQubits} qubit`,
    `const circuit = new QuantumCircuit(${numQubits});`,
    '',
    lang === 'en'
      ? '// 2. Add quantum gates to the circuit'
      : '// 2. Tambahkan gerbang kuantum ke sirkuit',
  ];

  for (const g of sorted) {
    if (g.type === 'measure') {
      lines.push(`circuit.addMeasure(${g.targets[0]}, 'c', ${g.targets[0]});`);
    } else if (g.type === 'cx' || g.type === 'cz' || g.type === 'swap' || g.type === 'ccx') {
      lines.push(
        `circuit.addGate('${g.type}', ${g.step}, [${g.targets.join(', ')}]);`
      );
    } else if (g.type === 'rx' || g.type === 'ry' || g.type === 'rz') {
      lines.push(
        `circuit.addGate('${g.type}', ${g.step}, ${g.targets[0]}, { params: { theta: '${formatAngleForQasm(g.angle)}' } });`
      );
    } else {
      lines.push(`circuit.addGate('${g.type}', ${g.step}, ${g.targets[0]});`);
    }
  }

  lines.push('');
  lines.push(
    lang === 'en'
      ? '// 3. Run simulation & export to OpenQASM 2.0'
      : '// 3. Jalankan simulasi & ekspor ke OpenQASM 2.0'
  );
  lines.push('circuit.run();');
  lines.push('const qasm = circuit.exportToQASM();');
  lines.push('console.log(circuit.probabilities());');
  lines.push('console.log(circuit.stateAsString());');

  return lines.join('\n');
}

function evalQasmAngle(expr: string): number {
  const clean = expr.trim().toLowerCase().replace(/\s+/g, '');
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

export function parseQasmToCircuit(qasm: string): {
  ok: true;
  numQubits: number;
  gates: CircuitGate[];
} | {
  ok: false;
  error: string;
} {
  const lines = qasm
    .split(/[\n;]+/)
    .map((l) => l.replace(/\/\/.*$/, '').trim())
    .filter(Boolean);

  let numQubits = 2;
  const gates: CircuitGate[] = [];
  const nextStepPerQubit: number[] = [];

  const ensureQubits = (n: number) => {
    numQubits = Math.min(4, Math.max(1, n));
    while (nextStepPerQubit.length < numQubits) nextStepPerQubit.push(0);
  };

  for (const line of lines) {
    if (line.startsWith('OPENQASM') || line.startsWith('include') || line.startsWith('creg') || line.startsWith('barrier')) {
      continue;
    }

    const qregMatch = line.match(/^qreg\s+\w+\[(\d+)\]$/i);
    if (qregMatch) {
      const requested = parseInt(qregMatch[1], 10);
      if (requested < 1 || requested > 4) {
        return { ok: false, error: `Workbench visual mendukung 1–4 qubit (ditemukan qreg[${requested}]).` };
      }
      ensureQubits(requested);
      continue;
    }

    const measMatch = line.match(/^measure\s+\w+\[(\d+)\]\s*->\s*\w+\[(\d+)\]$/i);
    if (measMatch) {
      ensureQubits(numQubits);
      const q = parseInt(measMatch[1], 10);
      if (q >= numQubits) return { ok: false, error: `Indeks qubit q[${q}] melebihi qreg[${numQubits}].` };
      const step = nextStepPerQubit[q];
      gates.push({ id: `g-m-${q}-${step}-${gates.length}`, type: 'measure', step, targets: [q] });
      nextStepPerQubit[q] = step + 1;
      continue;
    }

    const threeQMatch = line.match(
      /^ccx\s+\w+\[(\d+)\]\s*,\s*\w+\[(\d+)\]\s*,\s*\w+\[(\d+)\]$/i
    );
    if (threeQMatch) {
      ensureQubits(numQubits);
      const q0 = parseInt(threeQMatch[1], 10);
      const q1 = parseInt(threeQMatch[2], 10);
      const q2 = parseInt(threeQMatch[3], 10);
      if (q0 >= numQubits || q1 >= numQubits || q2 >= numQubits) {
        return {
          ok: false,
          error: `Indeks qubit pada "${line}" melebihi qreg[${numQubits}].`,
        };
      }
      if (new Set([q0, q1, q2]).size !== 3) {
        return {
          ok: false,
          error: 'Gerbang CCX (Toffoli) membutuhkan tiga qubit berbeda.',
        };
      }
      const lo = Math.min(q0, q1, q2);
      const hi = Math.max(q0, q1, q2);
      let step = 0;
      for (let q = lo; q <= hi; q++) {
        step = Math.max(step, nextStepPerQubit[q]);
      }
      gates.push({
        id: `g-ccx-${step}-${gates.length}`,
        type: 'ccx',
        step,
        targets: [q0, q1, q2],
      });
      for (let q = lo; q <= hi; q++) {
        nextStepPerQubit[q] = step + 1;
      }
      continue;
    }

    const twoQMatch = line.match(/^(cx|cz|swap)\s+\w+\[(\d+)\]\s*,\s*\w+\[(\d+)\]$/i);
    if (twoQMatch) {
      ensureQubits(numQubits);
      const type = twoQMatch[1].toLowerCase() as MultiGateType;
      const q0 = parseInt(twoQMatch[2], 10);
      const q1 = parseInt(twoQMatch[3], 10);
      if (q0 >= numQubits || q1 >= numQubits) {
        return { ok: false, error: `Indeks qubit pada "${line}" melebihi qreg[${numQubits}].` };
      }
      if (q0 === q1) {
        return { ok: false, error: `Gerbang ${type.toUpperCase()} membutuhkan dua qubit berbeda.` };
      }
      const lo = Math.min(q0, q1);
      const hi = Math.max(q0, q1);
      let step = 0;
      for (let q = lo; q <= hi; q++) {
        step = Math.max(step, nextStepPerQubit[q]);
      }
      gates.push({ id: `g-${type}-${step}-${gates.length}`, type, step, targets: [q0, q1] });
      for (let q = lo; q <= hi; q++) {
        nextStepPerQubit[q] = step + 1;
      }
      continue;
    }

    const rotMatch = line.match(/^(rx|ry|rz)\s*\(([^)]+)\)\s+\w+\[(\d+)\]$/i);
    if (rotMatch) {
      ensureQubits(numQubits);
      const type = rotMatch[1].toLowerCase() as 'rx' | 'ry' | 'rz';
      const angle = evalQasmAngle(rotMatch[2]);
      const q = parseInt(rotMatch[3], 10);
      if (q >= numQubits) return { ok: false, error: `Indeks qubit q[${q}] melebihi qreg[${numQubits}].` };
      const step = nextStepPerQubit[q];
      gates.push({ id: `g-${type}-${step}-${gates.length}`, type, step, targets: [q], angle });
      nextStepPerQubit[q] = step + 1;
      continue;
    }

    const singleMatch = line.match(/^(h|x|y|z|sdg|tdg|s|t)\s+\w+\[(\d+)\]$/i);
    if (singleMatch) {
      ensureQubits(numQubits);
      const type = singleMatch[1].toLowerCase() as SingleGateType;
      const q = parseInt(singleMatch[2], 10);
      if (q >= numQubits) return { ok: false, error: `Indeks qubit q[${q}] melebihi qreg[${numQubits}].` };
      const step = nextStepPerQubit[q];
      gates.push({ id: `g-${type}-${step}-${gates.length}`, type, step, targets: [q] });
      nextStepPerQubit[q] = step + 1;
      continue;
    }

    return { ok: false, error: `Instruksi OpenQASM tidak dikenali: "${line}"` };
  }

  return { ok: true, numQubits, gates };
}

export const PRESET_CIRCUITS: PresetCircuit[] = [
  {
    id: 'bell-phi-plus',
    name: 'Bell State (|Φ+⟩)',
    subtitle: 'Superposisi H(q0) + Entanglement CNOT(q0, q1) → 50% |00⟩, 50% |11⟩',
    numQubits: 2,
    gates: [
      { id: 'bell-h', type: 'h', step: 0, targets: [0] },
      { id: 'bell-cx', type: 'cx', step: 1, targets: [0, 1] },
      { id: 'bell-m0', type: 'measure', step: 2, targets: [0] },
      { id: 'bell-m1', type: 'measure', step: 2, targets: [1] },
    ],
  },
  {
    id: 'pure-superposition',
    name: 'Superposisi Tunggal (H)',
    subtitle: 'Gerbang Hadamard pada q0 tanpa entanglement → 50% |00⟩, 50% |01⟩',
    numQubits: 2,
    gates: [
      { id: 'sup-h', type: 'h', step: 0, targets: [0] },
      { id: 'sup-m0', type: 'measure', step: 1, targets: [0] },
      { id: 'sup-m1', type: 'measure', step: 1, targets: [1] },
    ],
  },
  {
    id: 'ghz-3',
    name: 'GHZ State (3 Qubit)',
    subtitle: 'Entanglement 3-qubit penuh → 50% |000⟩ dan 50% |111⟩',
    numQubits: 3,
    gates: [
      { id: 'ghz-h', type: 'h', step: 0, targets: [0] },
      { id: 'ghz-cx1', type: 'cx', step: 1, targets: [0, 1] },
      { id: 'ghz-cx2', type: 'cx', step: 2, targets: [1, 2] },
      { id: 'ghz-m0', type: 'measure', step: 3, targets: [0] },
      { id: 'ghz-m1', type: 'measure', step: 3, targets: [1] },
      { id: 'ghz-m2', type: 'measure', step: 3, targets: [2] },
    ],
  },
  {
    id: 'quantum-interference',
    name: 'Interferensi Kuantum (H-Z-H)',
    subtitle: 'Fase Z membalik amplitudo sehingga H kedua menghasilkan |1⟩ secara deterministik',
    numQubits: 2,
    gates: [
      { id: 'int-h1', type: 'h', step: 0, targets: [0] },
      { id: 'int-z', type: 'z', step: 1, targets: [0] },
      { id: 'int-h2', type: 'h', step: 2, targets: [0] },
      { id: 'int-m0', type: 'measure', step: 3, targets: [0] },
      { id: 'int-m1', type: 'measure', step: 3, targets: [1] },
    ],
  },
  {
    id: 'double-hadamard',
    name: 'Double Hadamard (H → H)',
    subtitle: 'Dua H berturut-turut membatalkan keacakan dan kembali pasti ke |00⟩',
    numQubits: 2,
    gates: [
      { id: 'hh-1', type: 'h', step: 0, targets: [0] },
      { id: 'hh-2', type: 'h', step: 1, targets: [0] },
      { id: 'hh-m0', type: 'measure', step: 2, targets: [0] },
      { id: 'hh-m1', type: 'measure', step: 2, targets: [1] },
    ],
  },
  {
    id: 'toffoli-and',
    name: 'Toffoli AND Reversibel (CCX)',
    subtitle: 'Gerbang 3-qubit: jika q0=1 dan q1=1 maka q2 dibalik ke 1 tanpa menghapus info input',
    numQubits: 3,
    gates: [
      { id: 'tof-x0', type: 'x', step: 0, targets: [0] },
      { id: 'tof-x1', type: 'x', step: 0, targets: [1] },
      { id: 'tof-ccx', type: 'ccx', step: 1, targets: [0, 1, 2] },
      { id: 'tof-m0', type: 'measure', step: 2, targets: [0] },
      { id: 'tof-m1', type: 'measure', step: 2, targets: [1] },
      { id: 'tof-m2', type: 'measure', step: 2, targets: [2] },
    ],
  },
];

export interface GatePlacement {
  step: number;
  gate: string;
  targets: number[];
  angle?: number;
}

export interface ExperimentPreset {
  id: string;
  label: string;
  numQubits: number;
  description: string;
  gates: GatePlacement[];
}

export const grover2QubitPreset: ExperimentPreset = {
  id: 'grover-2q',
  label: "Grover's Search (|11⟩)",
  numQubits: 2,
  description:
    'Pencarian kuantum 2-qubit (Oracle + Diffuser) yang menemukan state |11⟩ dalam 1 iterasi.',
  gates: [
    // L1 (step 0): Superposisi awal merata (25% tiap basis)
    { step: 0, gate: 'h', targets: [0] },
    { step: 0, gate: 'h', targets: [1] },

    // L2 (step 1): Oracle - menandai |11⟩ dengan fase 180°
    { step: 1, gate: 'cz', targets: [0, 1] },

    // L3 - L7 (step 2..6): Diffuser (Amplitude Amplification)
    { step: 2, gate: 'h', targets: [0] },
    { step: 2, gate: 'h', targets: [1] },

    { step: 3, gate: 'x', targets: [0] },
    { step: 3, gate: 'x', targets: [1] },

    { step: 4, gate: 'cz', targets: [0, 1] },

    { step: 5, gate: 'x', targets: [0] },
    { step: 5, gate: 'x', targets: [1] },

    { step: 6, gate: 'h', targets: [0] },
    { step: 6, gate: 'h', targets: [1] },
  ],
};

export const quantumTeleportationPreset: ExperimentPreset = {
  id: 'teleportation-3q',
  label: 'Quantum Teleportation (3 Qubit)',
  numQubits: 3,
  description:
    'Mentransfer state rahasia ry(pi/3) dari q[0] (Alice, 25% |1⟩) ke q[2] (Bob) melalui entanglement q[1]-q[2] tanpa memindahkan partikel fisik.',
  gates: [
    // L1 (step 0): Siapkan state rahasia pada q[0] + mulai pasangan Bell q[1]-q[2]
    { step: 0, gate: 'ry', targets: [0], angle: Math.PI / 3 },
    { step: 0, gate: 'h', targets: [1] },

    // L2 (step 1): Selesaikan pasangan Bell antara q[1] dan q[2]
    { step: 1, gate: 'cx', targets: [1, 2] },

    // L3 (step 2): Alice menggabungkan payload q[0] dengan q[1]
    { step: 2, gate: 'cx', targets: [0, 1] },

    // L4 (step 3): Alice menerapkan Hadamard pada q[0]
    { step: 3, gate: 'h', targets: [0] },

    // L5 (step 4): Koreksi koheren Bob berdasarkan q[1]
    { step: 4, gate: 'cx', targets: [1, 2] },

    // L6 (step 5): Koreksi fase koheren Bob berdasarkan q[0] -> q[2] identik dgn q[0] awal
    { step: 5, gate: 'cz', targets: [0, 2] },

    // L7 (step 6): Pengukuran ketiga qubit
    { step: 6, gate: 'measure', targets: [0] },
    { step: 6, gate: 'measure', targets: [1] },
    { step: 6, gate: 'measure', targets: [2] },
  ],
};

function experimentPresetToCircuit(preset: ExperimentPreset): PresetCircuit {
  return {
    id: preset.id,
    name: preset.label,
    subtitle: preset.description,
    numQubits: preset.numQubits,
    gates: preset.gates.map((g, idx) => ({
      id: `${preset.id}-${idx}-${g.step}-${g.gate}`,
      type: g.gate as GateType,
      step: g.step,
      targets: [...g.targets],
      angle: g.angle,
    })),
  };
}

export const EXPERIMENT_PRESETS: ExperimentPreset[] = [
  ...PRESET_CIRCUITS.map((p) => ({
    id: p.id,
    label: p.name,
    numQubits: p.numQubits,
    description: p.subtitle,
    gates: p.gates.map((g) => ({
      step: g.step,
      gate: g.type,
      targets: [...g.targets],
      angle: g.angle,
    })),
  })),
  grover2QubitPreset,
  quantumTeleportationPreset,
];

PRESET_CIRCUITS.push(
  experimentPresetToCircuit(grover2QubitPreset),
  experimentPresetToCircuit(quantumTeleportationPreset)
);

const PRESET_COPY_EN: Record<string, { name: string; subtitle: string }> = {
  'bell-phi-plus': {
    name: 'Bell State (|Φ+⟩)',
    subtitle: 'Superposition H(q0) + Entanglement CNOT(q0, q1) → 50% |00⟩, 50% |11⟩',
  },
  'pure-superposition': {
    name: 'Single Superposition (H)',
    subtitle: 'Hadamard gate on q0 without entanglement → 50% |00⟩, 50% |01⟩',
  },
  'ghz-3': {
    name: 'GHZ State (3 Qubits)',
    subtitle: 'Full 3-qubit entanglement → 50% |000⟩ and 50% |111⟩',
  },
  'quantum-interference': {
    name: 'Quantum Interference (H-Z-H)',
    subtitle: 'Z phase flips amplitude so the second H deterministically outputs |1⟩',
  },
  'double-hadamard': {
    name: 'Double Hadamard (H → H)',
    subtitle: 'Two consecutive H gates cancel randomness and deterministically return |00⟩',
  },
  'toffoli-and': {
    name: 'Toffoli Reversible AND (CCX)',
    subtitle: '3-qubit gate: flips q2 to 1 when q0=1 and q1=1 without erasing input bits',
  },
  'grover-2q': {
    name: "Grover's Search (|11⟩)",
    subtitle: '2-qubit quantum search (Oracle + Diffuser) finding |11⟩ in 1 iteration.',
  },
  'teleportation-3q': {
    name: 'Quantum Teleportation (3 Qubits)',
    subtitle:
      'Transfers secret state ry(pi/3) from q[0] (Alice, 25% |1⟩) to q[2] (Bob) via q[1]-q[2] entanglement.',
  },
};

export function getLocalizedPreset(
  preset: PresetCircuit,
  lang: 'id' | 'en'
): { name: string; subtitle: string } {
  if (lang === 'en' && PRESET_COPY_EN[preset.id]) {
    return PRESET_COPY_EN[preset.id];
  }
  return { name: preset.name, subtitle: preset.subtitle };
}

export function appendUnitaryInverse(gates: CircuitGate[]): CircuitGate[] {
  const unitary = gates
    .filter((g) => g.type !== 'measure')
    .sort((a, b) => a.step - b.step);

  if (unitary.length === 0) return gates;

  const maxUnitaryStep = unitary.reduce((m, g) => Math.max(m, g.step), -1);
  const inverseGates: CircuitGate[] = [];

  for (let i = unitary.length - 1; i >= 0; i--) {
    const g = unitary[i];
    const mirroredStep = maxUnitaryStep + 1 + (maxUnitaryStep - g.step);
    let invType: GateType = g.type;
    let invAngle = g.angle;

    if (g.type === 's') {
      invType = 'sdg';
      invAngle = undefined;
    } else if (g.type === 'sdg') {
      invType = 's';
      invAngle = undefined;
    } else if (g.type === 't') {
      invType = 'tdg';
      invAngle = undefined;
    } else if (g.type === 'tdg') {
      invType = 't';
      invAngle = undefined;
    } else if (g.type === 'rx' || g.type === 'ry' || g.type === 'rz') {
      invAngle = -(g.angle ?? Math.PI / 2);
    }

    inverseGates.push({
      id: `inv-${g.id}-${mirroredStep}-${i}`,
      type: invType,
      step: mirroredStep,
      targets: [...g.targets],
      angle: invAngle,
    });
  }

  return [...unitary, ...inverseGates];
}

export const PYTHON_QISKIT_BRIDGE_CODE = `# Jalankan: pip install -r python_bridge/requirements.txt
# lalu: python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload --reload-exclude "venv/*"

import os
import time
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from qiskit import QuantumCircuit, transpile
from qiskit_aer import AerSimulator

load_dotenv()

LOCAL_SIMULATOR = AerSimulator()
ALLOWED_ORIGINS = [
    o.strip() for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",") if o.strip()
]

app = FastAPI(title="KuantumLab — Qiskit OpenQASM Bridge")
app.add_middleware(CORSMiddleware, allow_origins=ALLOWED_ORIGINS, allow_methods=["GET", "POST"], allow_headers=["*"])

class ExecuteRequest(BaseModel):
    qasm: str
    shots: int = Field(default=1024, ge=1, le=10000)
    use_ibm_runtime: bool = False
    wait_for_result: bool = False

def is_real_env_value(val: str | None) -> bool:
    if not val or not val.strip():
        return False
    lowered = val.strip().lower()
    return not any(p in lowered for p in ("tempel_", "your_token", "placeholder", "changeme"))

def get_ibm_service():
    from qiskit_ibm_runtime import QiskitRuntimeService
    token = os.getenv("IBM_QUANTUM_TOKEN")
    instance = os.getenv("IBM_QUANTUM_INSTANCE")
    if not is_real_env_value(token):
        raise HTTPException(status_code=400, detail="IBM_QUANTUM_TOKEN belum diatur dengan kunci valid di .env")
    return QiskitRuntimeService(
        channel="ibm_quantum_platform",
        token=token,
        instance=instance if is_real_env_value(instance) else None,
    )

@app.get("/health")
def health_check():
    return {
        "ok": True,
        "service": "kuantumlab-qiskit-bridge",
        "simulator": "AerSimulator",
        "ibmQuantumConfigured": is_real_env_value(os.getenv("IBM_QUANTUM_TOKEN")),
    }

@app.post("/execute")
def execute_qasm(req: ExecuteRequest):
    start = time.perf_counter()
    try:
        qc = QuantumCircuit.from_qasm_str(req.qasm)
    except Exception as err:
        raise HTTPException(status_code=400, detail=f"Sintaks OpenQASM 2.0 tidak valid: {err}")

    if qc.num_qubits < 1 or qc.num_qubits > 20:
        raise HTTPException(status_code=400, detail=f"Jumlah qubit ({qc.num_qubits}) harus antara 1–20 qubit.")

    if qc.num_clbits == 0 or qc.count_ops().get("measure", 0) == 0:
        qc.measure_all()

    if req.use_ibm_runtime:
        from qiskit.transpiler import generate_preset_pass_manager
        from qiskit_ibm_runtime import SamplerV2 as Sampler

        service = get_ibm_service()
        backend = service.least_busy(operational=True, simulator=False, min_num_qubits=qc.num_qubits)
        isa_circuit = generate_preset_pass_manager(backend=backend, optimization_level=1).run(qc)
        job = Sampler(mode=backend).run([(isa_circuit,)], shots=req.shots)
        if not req.wait_for_result:
            return {"status": "QUEUED", "jobId": job.job_id(), "backend": f"ibm-qpu:{backend.name}", "shots": req.shots}
        pub_result = job.result()[0]
        creg_name = next(iter(pub_result.data.keys()))
        raw_counts = getattr(pub_result.data, creg_name).get_counts()
        return {
            "status": "COMPLETED",
            "jobId": job.job_id(),
            "backend": f"ibm-qpu:{backend.name}",
            "shots": req.shots,
            "executionTimeMs": round((time.perf_counter() - start) * 1000, 2),
            "counts": {str(k).replace(" ", ""): int(v) for k, v in raw_counts.items()},
        }

    counts = LOCAL_SIMULATOR.run(transpile(qc, LOCAL_SIMULATOR), shots=req.shots).result().get_counts()
    return {
        "status": "COMPLETED",
        "backend": "qiskit-aer-simulator",
        "numQubits": qc.num_qubits,
        "shots": req.shots,
        "executionTimeMs": round((time.perf_counter() - start) * 1000, 2),
        "counts": {str(k).replace(" ", ""): int(v) for k, v in counts.items()},
    }

@app.get("/job/{job_id}")
def get_ibm_job_result(job_id: str):
    service = get_ibm_service()
    job = service.job(job_id)
    if str(job.status()) != "DONE":
        return {"jobId": job_id, "status": str(job.status())}
    pub_result = job.result()[0]
    creg_name = next(iter(pub_result.data.keys()))
    raw_counts = getattr(pub_result.data, creg_name).get_counts()
    return {
        "jobId": job_id,
        "status": "COMPLETED",
        "backend": f"ibm-qpu:{job.backend().name}",
        "counts": {str(k).replace(" ", ""): int(v) for k, v in raw_counts.items()},
    }
`;
