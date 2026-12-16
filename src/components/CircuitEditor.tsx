import React, { useState } from 'react';
import { Eraser, Plus, RotateCcw, Trash2, Undo2 } from 'lucide-react';
import { UI_COPY, useLanguage } from '../lib/i18n';
import {
  PRESET_CIRCUITS,
  appendUnitaryInverse,
  formatAngleForQasm,
  getLocalizedPreset,
  type CircuitGate,
  type GateType,
  type PresetCircuit,
} from '../lib/quantumEngine';

export type ToolSelection = GateType | 'erase';

interface CircuitEditorProps {
  numQubits: number;
  numColumns: number;
  gates: CircuitGate[];
  activeStep: number;
  onChangeNumQubits: (n: number) => void;
  onAddColumn: () => void;
  onUpdateGates: (gates: CircuitGate[]) => void;
  onSelectPreset: (preset: PresetCircuit) => void;
  onActiveStepChange: (step: number) => void;
}

interface GatePaletteItem {
  id: ToolSelection;
  label: string;
  descId: string;
  descEn: string;
  minQubits?: number;
  isRotation?: boolean;
}

const GATE_PALETTE: GatePaletteItem[] = [
  { id: 'h', label: 'H', descId: 'Hadamard (Superposisi)', descEn: 'Hadamard (Superposition)' },
  { id: 'x', label: 'X', descId: 'Pauli-X (Bit Flip / NOT)', descEn: 'Pauli-X (Bit Flip / NOT)' },
  { id: 'y', label: 'Y', descId: 'Pauli-Y', descEn: 'Pauli-Y' },
  { id: 'z', label: 'Z', descId: 'Pauli-Z (Phase Flip)', descEn: 'Pauli-Z (Phase Flip)' },
  { id: 's', label: 'S', descId: 'Phase π/2', descEn: 'Phase π/2' },
  { id: 't', label: 'T', descId: 'Gate π/8', descEn: 'π/8 Gate' },
  { id: 'rx', label: 'RX', descId: 'Rotasi X(θ)', descEn: 'X Rotation RX(θ)', isRotation: true },
  { id: 'ry', label: 'RY', descId: 'Rotasi Y(θ)', descEn: 'Y Rotation RY(θ)', isRotation: true },
  { id: 'rz', label: 'RZ', descId: 'Rotasi Z(θ)', descEn: 'Z Rotation RZ(θ)', isRotation: true },
  { id: 'cx', label: 'CX', descId: 'CNOT (2 Qubit · Entanglement)', descEn: 'CNOT (2 Qubits · Entanglement)', minQubits: 2 },
  { id: 'cz', label: 'CZ', descId: 'Controlled-Z (2 Qubit)', descEn: 'Controlled-Z (2 Qubits)', minQubits: 2 },
  { id: 'swap', label: 'SWAP', descId: 'Tukar 2 Qubit', descEn: 'Swap 2 Qubits', minQubits: 2 },
  { id: 'ccx', label: 'CCX', descId: 'Toffoli AND Reversibel (3 Qubit)', descEn: 'Toffoli Reversible AND (3 Qubits)', minQubits: 3 },
  { id: 'measure', label: 'M', descId: 'Pengukuran ke c[i]', descEn: 'Measure to c[i]' },
  { id: 'erase', label: 'Hapus', descId: 'Hapus gerbang pada sel', descEn: 'Remove gate at cell' },
];

export const CircuitEditor: React.FC<CircuitEditorProps> = ({
  numQubits,
  numColumns,
  gates,
  activeStep,
  onChangeNumQubits,
  onAddColumn,
  onUpdateGates,
  onSelectPreset,
  onActiveStepChange,
}) => {
  const { lang } = useLanguage();
  const copy = UI_COPY[lang].editor;
  const [selectedTool, setSelectedTool] = useState<ToolSelection>('h');
  const [rotationDeg, setRotationDeg] = useState<number>(90);
  const [pendingTargets, setPendingTargets] = useState<{
    step: number;
    qubits: number[];
  } | null>(null);

  const requiredTargets =
    selectedTool === 'ccx'
      ? 3
      : selectedTool === 'cx' || selectedTool === 'cz' || selectedTool === 'swap'
        ? 2
        : 1;

  const isRotationTool =
    selectedTool === 'rx' || selectedTool === 'ry' || selectedTool === 'rz';

  const getGateAt = (step: number, qubit: number): CircuitGate | undefined => {
    return gates.find((g) => g.step === step && g.targets.includes(qubit));
  };

  const removeConflictingGates = (
    list: CircuitGate[],
    step: number,
    qubitsToClear: number[]
  ) => {
    const lo = Math.min(...qubitsToClear);
    const hi = Math.max(...qubitsToClear);
    return list.filter((g) => {
      if (g.step !== step) return true;
      return !g.targets.some((t) => t >= lo && t <= hi);
    });
  };

  const handleCellClick = (step: number, qubit: number) => {
    const existing = getGateAt(step, qubit);

    if (selectedTool === 'erase') {
      if (existing) {
        onUpdateGates(gates.filter((g) => g.id !== existing.id));
      }
      setPendingTargets(null);
      return;
    }

    if (requiredTargets > 1) {
      if (numQubits < requiredTargets) return;
      if (!pendingTargets || pendingTargets.step !== step) {
        setPendingTargets({ step, qubits: [qubit] });
        return;
      }
      if (pendingTargets.qubits.includes(qubit)) {
        const nextQ = pendingTargets.qubits.filter((q) => q !== qubit);
        setPendingTargets(nextQ.length > 0 ? { step, qubits: nextQ } : null);
        return;
      }

      const combined = [...pendingTargets.qubits, qubit];
      if (combined.length < requiredTargets) {
        setPendingTargets({ step, qubits: combined });
        return;
      }

      const cleaned = removeConflictingGates(gates, step, combined);
      const newGate: CircuitGate = {
        id: `gate-${selectedTool}-${step}-${Date.now()}`,
        type: selectedTool as GateType,
        step,
        targets: combined,
      };
      onUpdateGates([...cleaned, newGate]);
      setPendingTargets(null);
      onActiveStepChange(step + 1);
      return;
    }

    // Single-qubit gate toggle or replace
    setPendingTargets(null);
    if (
      existing &&
      existing.type === selectedTool &&
      existing.targets.length === 1 &&
      (!isRotationTool ||
        Math.abs((existing.angle ?? 0) - (rotationDeg * Math.PI) / 180) < 1e-4)
    ) {
      onUpdateGates(gates.filter((g) => g.id !== existing.id));
      return;
    }

    const cleaned = removeConflictingGates(gates, step, [qubit]);
    const angleRad = isRotationTool ? (rotationDeg * Math.PI) / 180 : undefined;
    const newGate: CircuitGate = {
      id: `gate-${selectedTool}-${step}-${qubit}-${Date.now()}`,
      type: selectedTool,
      step,
      targets: [qubit],
      angle: angleRad,
    };
    onUpdateGates([...cleaned, newGate]);
    onActiveStepChange(step + 1);
  };

  const handleToolSelect = (tool: ToolSelection) => {
    setSelectedTool(tool);
    setPendingTargets(null);
  };

  const handleAppendInverse = () => {
    setPendingTargets(null);
    const reversed = appendUnitaryInverse(gates);
    onUpdateGates(reversed);
    const maxStep = reversed.reduce((m, g) => Math.max(m, g.step), 0);
    onActiveStepChange(maxStep + 1);
  };

  const rowHeight = 56;
  const colWidth = 76;
  const maxGateStep = gates.reduce((m, g) => Math.max(m, g.step), -1);
  const visibleColumns = Math.max(numColumns, maxGateStep + 1);
  const hasUnitaryGates = gates.some((g) => g.type !== 'measure');

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      {/* Top Toolbar: Presets & Qubit Count */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 mr-1">{copy.experiments}</span>
          {PRESET_CIRCUITS.map((preset) => {
            const localized = getLocalizedPreset(preset, lang);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setPendingTargets(null);
                  onSelectPreset(preset);
                }}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title={localized.subtitle}
              >
                {localized.name}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[1, 2, 3, 4].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => {
                  setPendingTargets(null);
                  onChangeNumQubits(q);
                }}
                className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  numQubits === q
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {q}Q
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={!hasUnitaryGates}
            onClick={handleAppendInverse}
            title={copy.testReversibleTitle}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-sky-700 border border-sky-200 bg-sky-50/70 hover:bg-sky-100/70 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>{copy.testReversible}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPendingTargets(null);
              onUpdateGates([]);
              onActiveStepChange(0);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-rose-700 border border-slate-200 rounded-lg hover:border-rose-200 hover:bg-rose-50/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{copy.clear}</span>
          </button>
        </div>
      </div>

      {/* Gate Palette */}
      <div className="py-4 border-b border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
          <div className="text-xs font-medium text-slate-600">
            {copy.palettePrompt}
          </div>
          {pendingTargets && (
            <div className="text-xs font-medium text-sky-700 bg-sky-50 border border-sky-200 px-2.5 py-1 rounded-md">
              {copy.pendingControl(
                pendingTargets.qubits.map((q) => `q[${q}]`),
                pendingTargets.step + 1,
                pendingTargets.qubits.length + 1 === requiredTargets
                  ? copy.roleTarget
                  : copy.roleSecondControl
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {GATE_PALETTE.map((item) => {
            const disabled = item.minQubits !== undefined && numQubits < item.minQubits;
            const active = selectedTool === item.id;
            const desc = lang === 'en' ? item.descEn : item.descId;
            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => handleToolSelect(item.id)}
                title={
                  disabled && item.minQubits !== undefined
                    ? copy.requiresMinQubits(desc, item.minQubits)
                    : desc
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                  disabled
                    ? 'opacity-40 cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400'
                    : active
                      ? item.id === 'erase'
                        ? 'bg-rose-600 border-rose-600 text-white cursor-pointer'
                        : 'bg-sky-600 border-sky-600 text-white cursor-pointer'
                      : 'bg-white border-slate-200 text-slate-800 hover:border-slate-300 hover:bg-slate-50 cursor-pointer'
                }`}
              >
                {item.id === 'erase' ? (
                  <span className="inline-flex items-center gap-1 font-sans">
                    <Eraser className="w-3.5 h-3.5" />
                    {copy.eraseLabel}
                  </span>
                ) : (
                  item.label
                )}
              </button>
            );
          })}
        </div>

        {isRotationTool && (
          <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-4">
            <label className="text-xs font-medium text-slate-700 flex items-center gap-3">
              <span>{copy.rotationAngle(selectedTool.toUpperCase())}</span>
              <input
                type="range"
                min={-180}
                max={180}
                step={15}
                value={rotationDeg}
                onChange={(e) => setRotationDeg(Number(e.target.value))}
                className="w-44 accent-sky-600 cursor-pointer"
              />
              <span className="font-mono text-xs text-slate-900 tabular-nums w-24">
                {rotationDeg}° ({formatAngleForQasm((rotationDeg * Math.PI) / 180)})
              </span>
            </label>
          </div>
        )}
      </div>

      {/* Circuit Wire Matrix */}
      <div className="pt-4 overflow-x-auto">
        <div className="inline-block min-w-full">
          {/* Column headers */}
          <div className="flex items-center mb-2 pl-20">
            {Array.from({ length: visibleColumns }).map((_, step) => {
              const isHighlighted = activeStep === step + 1;
              return (
                <button
                  key={step}
                  type="button"
                  onClick={() => onActiveStepChange(step + 1)}
                  style={{ width: colWidth }}
                  className={`shrink-0 text-center py-1 rounded text-[11px] font-mono tabular-nums transition-colors cursor-pointer ${
                    isHighlighted
                      ? 'bg-sky-100 text-sky-900 font-semibold'
                      : 'text-slate-400 hover:text-slate-700'
                  }`}
                >
                  L{step + 1}
                </button>
              );
            })}
            <button
              type="button"
              onClick={onAddColumn}
              className="ml-2 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              title={copy.addColumnTitle}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{copy.addColumn}</span>
            </button>
          </div>

          {/* Circuit Grid + Vertical Two-Qubit Connectors */}
          <div className="relative">
            {/* SVG overlay for multi-qubit vertical connectors */}
            <svg
              className="absolute top-0 left-20 pointer-events-none"
              width={visibleColumns * colWidth}
              height={numQubits * rowHeight}
            >
              {gates
                .filter(
                  (g) =>
                    (g.type === 'cx' ||
                      g.type === 'cz' ||
                      g.type === 'swap' ||
                      g.type === 'ccx') &&
                    g.targets.length >= 2
                )
                .map((g) => {
                  const x = g.step * colWidth + colWidth / 2;
                  const minQ = Math.min(...g.targets);
                  const maxQ = Math.max(...g.targets);
                  const y1 = minQ * rowHeight + rowHeight / 2;
                  const y2 = maxQ * rowHeight + rowHeight / 2;
                  return (
                    <line
                      key={g.id}
                      x1={x}
                      y1={y1}
                      x2={x}
                      y2={y2}
                      stroke="#0f172a"
                      strokeWidth="2"
                    />
                  );
                })}
            </svg>

            {Array.from({ length: numQubits }).map((_, q) => (
              <div key={q} className="flex items-center" style={{ height: rowHeight }}>
                {/* Qubit label */}
                <div className="w-20 shrink-0 pr-3 flex items-center justify-end gap-1.5">
                  <span className="font-mono text-xs font-semibold text-slate-800 tabular-nums">
                    q[{q}]
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">|0⟩</span>
                </div>

                {/* Wire + Cells */}
                <div className="relative flex items-center">
                  {/* Horizontal wire */}
                  <div
                    className="absolute left-0 right-0 h-px bg-slate-300"
                    style={{ width: visibleColumns * colWidth }}
                  />

                  {Array.from({ length: visibleColumns }).map((_, step) => {
                    const gate = getGateAt(step, q);
                    const isPendingHere =
                      pendingTargets?.step === step &&
                      pendingTargets.qubits.includes(q);
                    const isActiveCol = activeStep === step + 1;

                    let cellContent: React.ReactNode = (
                      <span className="w-2 h-2 rounded-full bg-transparent group-hover:bg-sky-300 transition-colors" />
                    );

                    if (isPendingHere) {
                      cellContent = (
                        <span className="w-8 h-8 rounded-md bg-sky-600 text-white font-mono text-xs font-bold flex items-center justify-center ring-2 ring-sky-200">
                          ●
                        </span>
                      );
                    } else if (gate) {
                      if (gate.type === 'cx') {
                        const isControl = gate.targets[0] === q;
                        cellContent = isControl ? (
                          <span className="w-4 h-4 rounded-full bg-slate-900 border-2 border-white shadow-xs" />
                        ) : (
                          <span className="w-8 h-8 rounded-full bg-white border-2 border-slate-900 text-slate-900 font-mono text-base font-bold flex items-center justify-center">
                            ⊕
                          </span>
                        );
                      } else if (gate.type === 'ccx') {
                        const isTarget = gate.targets[2] === q;
                        cellContent = !isTarget ? (
                          <span className="w-4 h-4 rounded-full bg-slate-900 border-2 border-white shadow-xs" />
                        ) : (
                          <span className="w-8 h-8 rounded-full bg-white border-2 border-slate-900 text-slate-900 font-mono text-base font-bold flex items-center justify-center">
                            ⊕
                          </span>
                        );
                      } else if (gate.type === 'cz') {
                        cellContent = (
                          <span className="w-4 h-4 rounded-full bg-sky-600 border-2 border-white shadow-xs" />
                        );
                      } else if (gate.type === 'swap') {
                        cellContent = (
                          <span className="w-7 h-7 rounded bg-white border border-slate-400 text-slate-900 font-mono text-sm font-bold flex items-center justify-center">
                            ×
                          </span>
                        );
                      } else if (gate.type === 'measure') {
                        cellContent = (
                          <span className="w-10 h-9 rounded-md bg-slate-900 text-white font-mono text-xs font-semibold flex items-center justify-center">
                            M→c{q}
                          </span>
                        );
                      } else {
                        const isH = gate.type === 'h';
                        const isRot =
                          gate.type === 'rx' || gate.type === 'ry' || gate.type === 'rz';
                        cellContent = (
                          <span
                            className={`min-w-10 px-1.5 h-9 rounded-md border font-mono text-xs font-semibold flex flex-col items-center justify-center leading-none ${
                              isH
                                ? 'bg-sky-600 border-sky-700 text-white'
                                : 'bg-white border-slate-300 text-slate-900 hover:border-slate-400'
                            }`}
                          >
                            <span>
                              {gate.type === 'sdg'
                                ? 'S†'
                                : gate.type === 'tdg'
                                  ? 'T†'
                                  : gate.type.toUpperCase()}
                            </span>
                            {isRot && gate.angle !== undefined && (
                              <span className="text-[9px] opacity-75 mt-0.5">
                                {formatAngleForQasm(gate.angle)}
                              </span>
                            )}
                          </span>
                        );
                      }
                    }

                    return (
                      <button
                        key={step}
                        type="button"
                        onClick={() => handleCellClick(step, q)}
                        style={{ width: colWidth, height: rowHeight }}
                        className={`group relative z-10 flex items-center justify-center transition-colors cursor-pointer ${
                          isActiveCol ? 'bg-sky-50/60' : 'hover:bg-slate-50/70'
                        }`}
                        aria-label={`Qubit ${q} ${lang === 'en' ? 'Step' : 'Langkah'} ${step + 1}${gate ? ` gate ${gate.type}` : ''}`}
                      >
                        {cellContent}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Step-by-Step Time-Slice Scrubber */}
      <div className="mt-4 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onActiveStepChange(0)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{copy.resetToZero}</span>
          </button>
          <span className="text-xs font-medium text-slate-600">
            {copy.inspectStep}
          </span>
        </div>

        <div className="text-xs font-mono tabular-nums text-slate-500">
          {copy.endianNotePrefix}{' '}
          <span className="text-slate-800">|q[{numQubits - 1}]…q[0]⟩</span>{' '}
          {copy.endianNoteSuffix}
        </div>
      </div>
    </div>
  );
};
