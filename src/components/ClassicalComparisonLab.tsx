import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { UI_COPY, useLanguage } from '../lib/i18n';
import type { CircuitGate } from '../lib/quantumEngine';

interface ClassicalComparisonLabProps {
  onLoadCircuit: (numQubits: number, gates: CircuitGate[]) => void;
}

interface GateComparisonRow {
  id: string;
  gateName: string;
  tsAnalogId: string;
  tsAnalogEn: string;
  summaryId: string;
  summaryEn: string;
  snippetId: string;
  snippetEn: string;
  numQubits: number;
  gates: CircuitGate[];
  actionLabelId: string;
  actionLabelEn: string;
}

const GATE_COMPARISONS: GateComparisonRow[] = [
  {
    id: 'pauli-x',
    gateName: 'Pauli-X (X)',
    tsAnalogId: 'bit = !bit',
    tsAnalogEn: 'bit = !bit',
    summaryId:
      'Membalik state qubit secara pasti (|0⟩ menjadi |1⟩, |1⟩ menjadi |0⟩) dengan rotasi 180° pada Bola Bloch.',
    summaryEn:
      'Deterministically flips a qubit state (|0⟩ to |1⟩, |1⟩ to |0⟩) via a 180° rotation on the Bloch sphere.',
    snippetId: `let qubit: 0 | 1 = 0;\nqubit = qubit === 0 ? 1 : 0; // Hasil pasti: 1`,
    snippetEn: `let qubit: 0 | 1 = 0;\nqubit = qubit === 0 ? 1 : 0; // Deterministic: 1`,
    numQubits: 2,
    gates: [
      { id: 'cmp-x0', type: 'x', step: 0, targets: [0] },
      { id: 'cmp-xm0', type: 'measure', step: 1, targets: [0] },
      { id: 'cmp-xm1', type: 'measure', step: 1, targets: [1] },
    ],
    actionLabelId: 'Uji Pauli-X di Sirkuit',
    actionLabelEn: 'Test Pauli-X in Circuit',
  },
  {
    id: 'hadamard',
    gateName: 'Hadamard (H & H→H)',
    tsAnalogId: 'Math.random() < 0.5 (paralel)',
    tsAnalogEn: 'Math.random() < 0.5 (parallel)',
    summaryId:
      'Menciptakan superposisi 50% |0⟩ dan 50% |1⟩ bersamaan. Uniknya, jika H diterapkan 2 kali berturut-turut, interferensi gelombang mengembalikan qubit pasti ke |0⟩.',
    summaryEn:
      'Creates a simultaneous 50% |0⟩ and 50% |1⟩ superposition. Uniquely, applying H twice in a row interferes constructively back to |0⟩.',
    snippetId: `type Superposition = { prob0: number; prob1: number };\nfunction hadamard(): Superposition {\n  return { prob0: 0.5, prob1: 0.5 };\n}`,
    snippetEn: `type Superposition = { prob0: number; prob1: number };\nfunction hadamard(): Superposition {\n  return { prob0: 0.5, prob1: 0.5 }; // Both exist prior to measurement\n}`,
    numQubits: 2,
    gates: [
      { id: 'cmp-hh1', type: 'h', step: 0, targets: [0] },
      { id: 'cmp-hh2', type: 'h', step: 1, targets: [0] },
      { id: 'cmp-hhm0', type: 'measure', step: 2, targets: [0] },
      { id: 'cmp-hhm1', type: 'measure', step: 2, targets: [1] },
    ],
    actionLabelId: 'Uji H → H di Sirkuit',
    actionLabelEn: 'Test H → H in Circuit',
  },
  {
    id: 'cnot',
    gateName: 'CNOT (CX)',
    tsAnalogId: 'if (control === 1) target = !target',
    tsAnalogEn: 'if (control === 1) target = !target',
    summaryId:
      'Gerbang bersyarat 2-qubit. Bila digabung dengan Hadamard pada qubit kontrol, menghasilkan Entanglement |00⟩ dan |11⟩.',
    summaryEn:
      '2-qubit conditional gate. Combined with Hadamard on the control qubit, it creates Bell-state Entanglement (|00⟩ and |11⟩).',
    snippetId: `function cnot(control: 0 | 1, target: 0 | 1): [0 | 1, 0 | 1] {\n  if (control === 1) target = target === 0 ? 1 : 0;\n  return [control, target];\n}`,
    snippetEn: `function cnot(control: 0 | 1, target: 0 | 1): [0 | 1, 0 | 1] {\n  if (control === 1) target = target === 0 ? 1 : 0;\n  return [control, target];\n}`,
    numQubits: 2,
    gates: [
      { id: 'cmp-cx-h', type: 'h', step: 0, targets: [0] },
      { id: 'cmp-cx-g', type: 'cx', step: 1, targets: [0, 1] },
      { id: 'cmp-cx-m0', type: 'measure', step: 2, targets: [0] },
      { id: 'cmp-cx-m1', type: 'measure', step: 2, targets: [1] },
    ],
    actionLabelId: 'Uji H + CNOT di Sirkuit',
    actionLabelEn: 'Test H + CNOT in Circuit',
  },
  {
    id: 'toffoli',
    gateName: 'Toffoli (CCX)',
    tsAnalogId: 'if (c1 && c2) target = !target',
    tsAnalogEn: 'if (c1 && c2) target = !target',
    summaryId:
      'Gerbang bersyarat 3-qubit (AND reversibel). Membalik target hanya jika kedua kontrol bernilai 1 tanpa menghapus informasi input.',
    summaryEn:
      '3-qubit conditional gate (reversible AND). Flips the target only when both controls equal 1 without erasing input bits.',
    snippetId: `function toffoli(c1: 0 | 1, c2: 0 | 1, t: 0 | 1) {\n  if (c1 === 1 && c2 === 1) t = t === 0 ? 1 : 0;\n  return [c1, c2, t];\n}`,
    snippetEn: `function toffoli(c1: 0 | 1, c2: 0 | 1, t: 0 | 1) {\n  if (c1 === 1 && c2 === 1) t = t === 0 ? 1 : 0;\n  return [c1, c2, t];\n}`,
    numQubits: 3,
    gates: [
      { id: 'cmp-tof-x0', type: 'x', step: 0, targets: [0] },
      { id: 'cmp-tof-x1', type: 'x', step: 0, targets: [1] },
      { id: 'cmp-tof-ccx', type: 'ccx', step: 1, targets: [0, 1, 2] },
      { id: 'cmp-tof-m0', type: 'measure', step: 2, targets: [0] },
      { id: 'cmp-tof-m1', type: 'measure', step: 2, targets: [1] },
      { id: 'cmp-tof-m2', type: 'measure', step: 2, targets: [2] },
    ],
    actionLabelId: 'Uji Toffoli CCX di Sirkuit',
    actionLabelEn: 'Test Toffoli CCX in Circuit',
  },
];

const INPUT_PAIRS: Array<[0 | 1, 0 | 1]> = [
  [0, 0],
  [0, 1],
  [1, 0],
  [1, 1],
];

export const ClassicalComparisonLab: React.FC<ClassicalComparisonLabProps> = ({
  onLoadCircuit,
}) => {
  const { lang } = useLanguage();
  const copy = UI_COPY[lang].classicalLab;

  const [selectedInput, setSelectedInput] = useState<[0 | 1, 0 | 1]>([1, 1]);
  const [a, b] = selectedInput;
  const classicalAnd = a === 1 && b === 1 ? 1 : 0;
  const toffoliTarget = classicalAnd;

  const handleLoadAndScroll = (numQubits: number, gates: CircuitGate[]) => {
    onLoadCircuit(numQubits, gates);
    const el = document.getElementById('sirkuit');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div id="konsep-ts" className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="pb-4 border-b border-slate-200">
          <h3 className="text-base font-semibold text-slate-900">
            {copy.title}
          </h3>
          <p className="text-xs text-slate-600 mt-1">{copy.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-5">
          {GATE_COMPARISONS.map((item) => (
            <div
              key={item.id}
              className="border border-slate-200 rounded-lg p-4 flex flex-col justify-between bg-slate-50/40"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {item.gateName}
                  </span>
                  <code className="font-mono text-xs text-sky-700">
                    {lang === 'en' ? item.tsAnalogEn : item.tsAnalogId}
                  </code>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  {lang === 'en' ? item.summaryEn : item.summaryId}
                </p>

                <pre className="font-mono text-[11px] leading-relaxed bg-slate-900 text-slate-100 rounded-md p-3 overflow-x-auto">
                  <code>{lang === 'en' ? item.snippetEn : item.snippetId}</code>
                </pre>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-200 flex justify-end">
                <button
                  type="button"
                  onClick={() => handleLoadAndScroll(item.numQubits, item.gates)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>
                    {lang === 'en' ? item.actionLabelEn : item.actionLabelId}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              {copy.revTitle}
            </h3>
            <p className="text-xs text-slate-600 mt-1">{copy.revSubtitle}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-5 items-start">
          <div className="lg:col-span-4 space-y-3">
            <div className="text-xs font-semibold text-slate-800">
              {copy.pickInput}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {INPUT_PAIRS.map(([pa, pb]) => {
                const active = a === pa && b === pb;
                return (
                  <button
                    key={`${pa}-${pb}`}
                    type="button"
                    onClick={() => setSelectedInput([pa, pb])}
                    className={`px-3 py-2.5 rounded-lg border font-mono text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-sky-600 border-sky-600 text-white'
                        : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    a = {pa}, b = {pb}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                const gates: CircuitGate[] = [];
                if (a === 1) gates.push({ id: 'rev-x0', type: 'x', step: 0, targets: [0] });
                if (b === 1) gates.push({ id: 'rev-x1', type: 'x', step: 0, targets: [1] });
                gates.push({ id: 'rev-ccx', type: 'ccx', step: 1, targets: [0, 1, 2] });
                gates.push({ id: 'rev-m0', type: 'measure', step: 2, targets: [0] });
                gates.push({ id: 'rev-m1', type: 'measure', step: 2, targets: [1] });
                gates.push({ id: 'rev-m2', type: 'measure', step: 2, targets: [2] });
                handleLoadAndScroll(3, gates);
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{copy.simulateInput(a, b)}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="border border-slate-200 rounded-lg p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  {copy.classicalTitle}
                </span>
                <span className="text-xs font-medium text-amber-700">
                  {copy.irreversible}
                </span>
              </div>
              <div className="font-mono text-xs tabular-nums bg-slate-50 border border-slate-200 rounded p-3 space-y-1">
                <div>Input: ({a}, {b})</div>
                <div>
                  {copy.output1Bit} {classicalAnd}
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {classicalAnd === 0 ? copy.classicalLossZero : copy.classicalLossOne}
              </p>
            </div>

            <div className="border border-slate-200 rounded-lg p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  {copy.quantumTitle}
                </span>
                <span className="text-xs font-medium text-emerald-700">
                  {copy.reversible}
                </span>
              </div>
              <div className="font-mono text-xs tabular-nums bg-slate-50 border border-slate-200 rounded p-3 space-y-1">
                <div>Input: (q0={a}, q1={b}, q2=0)</div>
                <div>
                  Output: (q0={a}, q1={b}, q2={toffoliTarget})
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {copy.quantumPreserved(toffoliTarget)}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
