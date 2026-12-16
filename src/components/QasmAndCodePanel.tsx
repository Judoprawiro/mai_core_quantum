import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, RefreshCw } from 'lucide-react';
import { UI_COPY, useLanguage } from '../lib/i18n';
import {
  PYTHON_QISKIT_BRIDGE_CODE,
  parseQasmToCircuit,
  type CircuitGate,
} from '../lib/quantumEngine';

interface QasmAndCodePanelProps {
  qasmCode: string;
  tsCode: string;
  onApplyQasm: (numQubits: number, gates: CircuitGate[]) => void;
}

export const QasmAndCodePanel: React.FC<QasmAndCodePanelProps> = ({
  qasmCode,
  tsCode,
  onApplyQasm,
}) => {
  const { lang } = useLanguage();
  const copy = UI_COPY[lang].qasmPanel;

  const [activeTab, setActiveTab] = useState<'qasm' | 'typescript' | 'python'>('qasm');
  const [editableQasm, setEditableQasm] = useState<string>(qasmCode);
  const [parseError, setParseError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    setEditableQasm(qasmCode);
    setParseError(null);
  }, [qasmCode]);

  const currentContent =
    activeTab === 'qasm'
      ? editableQasm
      : activeTab === 'typescript'
        ? tsCode
        : PYTHON_QISKIT_BRIDGE_CODE;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadQasm = () => {
    const blob = new Blob([editableQasm], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'circuit.qasm';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleApplyToCircuit = () => {
    const parsed = parseQasmToCircuit(editableQasm);
    if (!parsed.ok) {
      setParseError(parsed.error);
      return;
    }
    setParseError(null);
    onApplyQasm(parsed.numQubits, parsed.gates);
  };

  const isDirty = activeTab === 'qasm' && editableQasm.trim() !== qasmCode.trim();

  return (
    <div id="openqasm" className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {copy.title}
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">{copy.subtitle}</p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('qasm')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'qasm'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {copy.tabQasm}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('typescript')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'typescript'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {copy.tabTs}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('python')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'python'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {copy.tabPy}
          </button>
        </div>
      </div>

      <div className="mt-4">
        {activeTab === 'qasm' ? (
          <textarea
            value={editableQasm}
            onChange={(e) => {
              setEditableQasm(e.target.value);
              if (parseError) setParseError(null);
            }}
            spellCheck={false}
            rows={11}
            className="w-full font-mono text-xs leading-relaxed bg-slate-900 text-slate-100 rounded-lg p-4 border border-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500 resize-y"
            aria-label="Editor OpenQASM 2.0"
          />
        ) : (
          <pre className="w-full font-mono text-xs leading-relaxed bg-slate-900 text-slate-100 rounded-lg p-4 border border-slate-800 overflow-x-auto max-h-72">
            <code>{currentContent}</code>
          </pre>
        )}

        {parseError && (
          <div className="mt-2.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
            {copy.parseErrPrefix} {parseError}
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {activeTab === 'qasm' && (
              <button
                type="button"
                onClick={handleApplyToCircuit}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isDirty
                    ? 'bg-sky-600 text-white hover:bg-sky-700'
                    : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{copy.applyToCircuit}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleDownloadQasm}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{copy.downloadQasm}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700">{copy.copied}</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>{copy.copyCode}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
