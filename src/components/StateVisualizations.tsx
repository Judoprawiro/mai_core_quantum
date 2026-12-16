import React from 'react';
import { UI_COPY, useLanguage } from '../lib/i18n';
import { BlochSphereSvg } from './BlochSphereSvg';
import type { StepSnapshot } from '../lib/quantumEngine';

interface StateVisualizationsProps {
  snapshots: StepSnapshot[];
  activeStep: number;
  onSelectStep: (step: number) => void;
}

function formatComplex(re: number, im: number): string {
  const r = Math.abs(re) < 1e-4 ? 0 : re;
  const i = Math.abs(im) < 1e-4 ? 0 : im;
  const sign = i >= 0 ? '+' : '-';
  return `${r.toFixed(3)} ${sign} ${Math.abs(i).toFixed(3)}i`;
}

export const StateVisualizations: React.FC<StateVisualizationsProps> = ({
  snapshots,
  activeStep,
  onSelectStep,
}) => {
  const { lang } = useLanguage();
  const copy = UI_COPY[lang].stateViz;

  const clampedStep = Math.min(Math.max(0, activeStep), snapshots.length - 1);
  const current = snapshots[clampedStep];

  const hasSuperposition =
    current.basisStates.filter((b) => b.probability > 1e-4).length > 1;
  const isEntangled = current.entanglementBits > 0.05;

  return (
    <div className="space-y-6">
      {/* Step Snapshot Timeline Selector */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              {copy.title}
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              {current.label}: {current.description}
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs font-medium">
            <span className={hasSuperposition ? 'text-sky-700' : 'text-slate-500'}>
              {hasSuperposition ? copy.superpositionActive : copy.singleBasis}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className={isEntangled ? 'text-emerald-700' : 'text-slate-500'}>
              {isEntangled
                ? copy.entangled(current.entanglementBits.toFixed(2))
                : copy.notEntangled}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {snapshots.map((snap) => {
            const active = snap.stepIndex === clampedStep;
            return (
              <button
                key={snap.stepIndex}
                type="button"
                onClick={() => onSelectStep(snap.stepIndex)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {snap.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Probability Histogram + Statevector Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-baseline justify-between gap-2 mb-4">
              <h3 className="text-base font-semibold text-slate-900">
                {copy.probTitle}
              </h3>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {copy.statesCount(
                  current.blochVectors.length,
                  current.basisStates.length
                )}
              </span>
            </div>

            <div className="space-y-2.5">
              {current.basisStates.map((basis) => {
                const pct = basis.probability * 100;
                const isNonZero = pct > 0.05;
                return (
                  <div key={basis.ket} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span
                        className={`font-semibold ${
                          isNonZero ? 'text-slate-900' : 'text-slate-400'
                        }`}
                      >
                        |{basis.ket}⟩
                      </span>
                      <span
                        className={
                          isNonZero ? 'text-slate-800 font-medium' : 'text-slate-400'
                        }
                      >
                        {pct.toFixed(2)}%
                      </span>
                    </div>
                    <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${
                          isNonZero ? 'bg-sky-600' : 'bg-slate-200'
                        }`}
                        style={{ width: `${Math.max(pct, isNonZero ? 2 : 0)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500">
            {copy.probFootnote}
          </p>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <h3 className="text-base font-semibold text-slate-900">
              {copy.svTitle}
            </h3>
            <span className="font-mono text-xs text-slate-500">α = a + bi</span>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500">
                  <th className="pb-2 pr-3">{copy.colBasis}</th>
                  <th className="pb-2 pr-3">{copy.colAmp}</th>
                  <th className="pb-2 pr-3 text-right">{copy.colProb}</th>
                  <th className="pb-2 text-right">{copy.colPhase}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono text-xs tabular-nums">
                {current.basisStates.map((b) => {
                  const active = b.probability > 1e-4;
                  const phaseDeg = (b.phaseRad * 180) / Math.PI;
                  return (
                    <tr
                      key={b.ket}
                      className={active ? 'text-slate-900' : 'text-slate-400'}
                    >
                      <td className="py-2 pr-3 font-semibold">|{b.ket}⟩</td>
                      <td className="py-2 pr-3">
                        {formatComplex(b.amplitude.re, b.amplitude.im)}
                      </td>
                      <td className="py-2 pr-3 text-right">
                        {(b.probability * 100).toFixed(2)}%
                      </td>
                      <td className="py-2 text-right">
                        <span className="inline-flex items-center justify-end gap-1.5">
                          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                            <circle
                              cx="7"
                              cy="7"
                              r="5.5"
                              fill="none"
                              stroke={active ? '#cbd5e1' : '#e2e8f0'}
                              strokeWidth="1.2"
                            />
                            {active && (
                              <line
                                x1="7"
                                y1="7"
                                x2={7 + 5 * Math.cos(b.phaseRad)}
                                y2={7 - 5 * Math.sin(b.phaseRad)}
                                stroke="#0284c7"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                              />
                            )}
                          </svg>
                          <span>{active ? `${phaseDeg.toFixed(0)}°` : '—'}</span>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Bloch Spheres */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <h3 className="text-base font-semibold text-slate-900">
            {copy.blochTitle}
          </h3>
          <span className="text-xs text-slate-500">{copy.blochHint}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {current.blochVectors.map((vec) => (
            <BlochSphereSvg key={vec.qubit} vector={vec} />
          ))}
        </div>
      </div>
    </div>
  );
};
