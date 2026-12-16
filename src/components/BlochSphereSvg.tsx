import React from 'react';
import { UI_COPY, useLanguage } from '../lib/i18n';
import type { BlochVector } from '../lib/quantumEngine';

interface BlochSphereSvgProps {
  vector: BlochVector;
}

export const BlochSphereSvg: React.FC<BlochSphereSvgProps> = ({ vector }) => {
  const { lang } = useLanguage();
  const labels = UI_COPY[lang].stateViz.blochStates;
  const { qubit, x, y, z, purity, probOne, entropy } = vector;
  const cx = 76;
  const cy = 76;
  const R = 50;

  const proj = (bx: number, by: number, bz: number) => {
    const px = cx - bx * R * 0.42 + by * R * 0.88;
    const py = cy - bz * R * 0.92 + bx * R * 0.28;
    return { x: px, y: py };
  };

  const tip = proj(x, y, z);
  const mag = Math.sqrt(x * x + y * y + z * z);

  const zTop = proj(0, 0, 1);
  const zBot = proj(0, 0, -1);
  const xPos = proj(1, 0, 0);
  const xNeg = proj(-1, 0, 0);
  const yPos = proj(0, 1, 0);
  const yNeg = proj(0, -1, 0);

  let stateLabel: string = labels.superposition;
  if (entropy > 0.85) {
    stateLabel = labels.fullEntangled;
  } else if (entropy > 0.1) {
    stateLabel = labels.partialEntangled;
  } else if (z > 0.98) {
    stateLabel = labels.basis0;
  } else if (z < -0.98) {
    stateLabel = labels.basis1;
  } else if (Math.abs(z) < 0.05 && mag > 0.95) {
    stateLabel = labels.equator;
  }

  return (
    <div className="flex flex-col border border-slate-200 bg-white rounded-lg p-3">
      <div className="flex items-baseline justify-between gap-2 mb-1">
        <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
          q[{qubit}]
        </span>
        <span className="text-xs font-medium text-slate-600 truncate">
          {stateLabel}
        </span>
      </div>

      <svg
        viewBox="0 0 152 152"
        className="w-full max-w-[148px] mx-auto select-none"
        role="img"
        aria-label={
          lang === 'en'
            ? `Bloch sphere for qubit ${qubit}: ${stateLabel}`
            : `Bola Bloch untuk qubit ${qubit}: ${stateLabel}`
        }
      >
        <circle
          cx={cx}
          cy={cy}
          r={R}
          fill="#f8fafc"
          stroke="#cbd5e1"
          strokeWidth="1.25"
        />

        <ellipse
          cx={cx}
          cy={cy}
          rx={R}
          ry={R * 0.3}
          fill="none"
          stroke="#cbd5e1"
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        <ellipse
          cx={cx}
          cy={cy}
          rx={R * 0.42}
          ry={R}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="1"
        />

        <line x1={zTop.x} y1={zTop.y} x2={zBot.x} y2={zBot.y} stroke="#94a3b8" strokeWidth="1" />
        <line x1={xNeg.x} y1={xNeg.y} x2={xPos.x} y2={xPos.y} stroke="#cbd5e1" strokeWidth="1" />
        <line x1={yNeg.x} y1={yNeg.y} x2={yPos.x} y2={yPos.y} stroke="#cbd5e1" strokeWidth="1" />

        <text x={zTop.x} y={zTop.y - 6} textAnchor="middle" className="fill-slate-700 font-mono text-[10px] font-medium">
          |0⟩
        </text>
        <text x={zBot.x} y={zBot.y + 12} textAnchor="middle" className="fill-slate-700 font-mono text-[10px] font-medium">
          |1⟩
        </text>
        <text x={xPos.x - 10} y={xPos.y + 6} textAnchor="end" className="fill-slate-500 font-mono text-[9px]">
          |+⟩
        </text>
        <text x={yPos.x + 8} y={yPos.y + 3} textAnchor="start" className="fill-slate-500 font-mono text-[9px]">
          |i⟩
        </text>

        <circle cx={cx} cy={cy} r="2.5" fill="#64748b" />

        {mag > 0.04 ? (
          <>
            <line
              x1={cx}
              y1={cy}
              x2={tip.x}
              y2={tip.y}
              stroke="#0284c7"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx={tip.x} cy={tip.y} r="4.5" fill="#0284c7" stroke="#ffffff" strokeWidth="1.5" />
          </>
        ) : (
          <circle
            cx={cx}
            cy={cy}
            r="7"
            fill="#0284c7"
            fillOpacity="0.18"
            stroke="#0284c7"
            strokeWidth="1.5"
            strokeDasharray="2 2"
          />
        )}
      </svg>

      <div className="mt-1.5 pt-2 border-t border-slate-100 grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums text-slate-600">
        <span>P(|1⟩): {(probOne * 100).toFixed(1)}%</span>
        <span>Tr(ρ²): {purity.toFixed(2)}</span>
        <span className="col-span-2 text-slate-500">
          r=({x.toFixed(2)}, {y.toFixed(2)}, {z.toFixed(2)})
        </span>
      </div>
    </div>
  );
};
