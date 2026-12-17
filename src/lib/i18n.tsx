import React, { createContext, useContext, useEffect, useState } from 'react';

export type Language = 'id' | 'en';

export interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
}

const STORAGE_KEY = 'kuantumlab-lang';

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'id',
  setLang: () => {},
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [lang, setLangState] = useState<Language>(() => {
    if (typeof window === 'undefined') return 'id';
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === 'en' ? 'en' : 'id';
  });

  const setLang = (next: Language) => {
    setLangState(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, next);
    }
  };

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return (
    <LanguageContext.Provider value={{ lang, setLang }}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

export const UI_COPY = {
  id: {
    nav: {
      circuit: 'Sirkuit',
      autopilot: 'Autopilot',
      openqasm: 'OpenQASM',
      restApi: 'REST API',
      deck: 'Deck',
      runBackend: 'Eksekusi Backend',
      running: 'Menjalankan...',
    },
    hero: {
      title: 'Simulasi Sirkuit Kuantum, Superposisi & Entanglement',
      subtitle:
        'Rancang sirkuit kuantum secara interaktif di TypeScript, amati evolusi amplitudo dan Bola Bloch per langkah, uji otomatis dengan Autopilot AI, ekspor ke standar industri OpenQASM 2.0, lalu kirim melalui REST API ke engine simulasi Node.js atau bridge Python Qiskit.',
      qubitUnit: 'Qubit',
      gateUnit: 'Gerbang',
      languageLabel: 'Bahasa',
    },
    sections: {
      s1Title: '01. Perancang Sirkuit Kuantum (TypeScript)',
      s1Hint: 'Klik sel untuk menempatkan gerbang atau gunakan eksperimen bawaan',
      s2Title: '02. Visualisasi Statevector & Bola Bloch',
      s2Hint: 'Mengamati transisi Superposisi (Hadamard) menuju Entanglement (CNOT)',
      sAutopilotTitle: '03. Autopilot Test Runner & Diagnostik AI',
      sAutopilotHint: 'Jalankan skenario uji otomatis dari bahasa natural, preset, atau JSON terstruktur',
      s3Title: '04. Ekspor OpenQASM 2.0 & Kode Sumber',
      s3Hint: 'Format standar untuk Qiskit, Cirq, Amazon Braket, dan IBM Quantum',
      s4Title: '05. Eksekusi Cloud / Backend via REST API',
      s4Hint: 'Ditenagai package quantum-circuit pada Express server & FastAPI Qiskit',
      s5Title: '06. Padanan Logika Klasik (TypeScript) & Reversibilitas',
      s5Hint: 'Pauli-X, Hadamard, CNOT, dan Toffoli CCX dibandingkan dengan operator TypeScript',
      s6Title: '07. Dokumentasi & Pitch Deck Teknis',
      s6Hint: 'Siap untuk presentasi kompetisi, demo juri, dan portofolio rekayasa',
    },
    editor: {
      experiments: 'Eksperimen:',
      testReversible: 'Uji Reversibel (U†)',
      testReversibleTitle:
        'Tambahkan kebalikan (invers U†) dari sirkuit untuk membuktikan komputasi kuantum selalu reversibel kembali ke |0⟩',
      clear: 'Kosongkan',
      palettePrompt:
        'Palet Gerbang Kuantum — pilih gerbang lalu klik sel kawat qubit',
      pendingControl: (qubits: string[], step: number, nextRole: string) =>
        `Kontrol dipilih pada ${qubits.join(', ')} (Langkah ${step}) — klik ${nextRole} pada kolom yang sama`,
      roleTarget: 'qubit target',
      roleSecondControl: 'kontrol ke-2',
      requiresMinQubits: (desc: string, min: number) =>
        `${desc} (membutuhkan minimal ${min} qubit)`,
      rotationAngle: (gate: string) => `Sudut Rotasi θ (${gate}):`,
      addColumn: 'Kolom',
      addColumnTitle: 'Tambah kolom langkah',
      resetToZero: 'Awal |0⟩',
      inspectStep: 'Inspeksi Langkah:',
      endianNotePrefix: 'Konvensi bitstring:',
      endianNoteSuffix: '(standar Qiskit & OpenQASM 2.0)',
      eraseLabel: 'Hapus',
    },
    stateViz: {
      title: 'Evolusi Keadaan Kuantum per Langkah',
      superpositionActive: '● Superposisi Aktif',
      singleBasis: '○ Keadaan Basis Tunggal',
      entangled: (bits: string) => `● Entanglement (${bits} ebit)`,
      notEntangled: '○ Tidak Terbelit',
      probTitle: 'Distribusi Probabilitas Basis',
      statesCount: (q: number, dim: number) => `2^${q} = ${dim} keadaan`,
      probFootnote:
        'Probabilitas dihitung eksak dari kuadrat magnitudo amplitudo kompleks |α|².',
      svTitle: 'Vektor Keadaan (Statevector & Fase)',
      colBasis: 'Basis',
      colAmp: 'Amplitudo (α)',
      colProb: 'Probabilitas',
      colPhase: 'Fase',
      blochTitle: 'Bola Bloch Tereduksi per Qubit',
      blochHint:
        'Saat dua qubit terbelit (entangled), vektor Bloch menyusut ke pusat bola (purity Tr(ρ²) = 0.50).',
      blochStates: {
        superposition: 'Superposisi',
        fullEntangled: 'Entangled Penuh',
        partialEntangled: 'Entangled Parsial',
        basis0: 'Basis |0⟩',
        basis1: 'Basis |1⟩',
        equator: 'Ekuator Superposisi',
      },
    },
    qasmPanel: {
      title: 'Ekspor Kode & OpenQASM 2.0',
      subtitle:
        'Sinkronisasi dua arah antara sirkuit visual, TypeScript quantum-circuit, OpenQASM 2.0, dan bridge Python Qiskit.',
      tabQasm: 'OpenQASM 2.0',
      tabTs: 'TypeScript',
      tabPy: 'Bridge Qiskit (Python)',
      parseErrPrefix: 'Gagal mem-parsing OpenQASM:',
      applyToCircuit: 'Terapkan OpenQASM ke Sirkuit',
      downloadQasm: 'Unduh .qasm',
      copyCode: 'Salin Kode',
      copied: 'Tersalin',
    },
    cloudPanel: {
      title: 'Eksekusi via REST API Backend',
      subtitlePrefix: 'Mengirim string OpenQASM 2.0 ke endpoint',
      subtitleSuffix: 'untuk dijalankan pada engine backend.',
      runBtn: 'Kirim & Eksekusi OpenQASM',
      runningBtn: 'Menjalankan...',
      targetTitle: 'Target Mesin Eksekusi',
      selectedBadge: 'Dipilih',
      bridgeUrlLabel: 'URL Endpoint Bridge Python (FastAPI + Qiskit)',
      checkStatus: 'Cek Status',
      checkingMsg: 'Memeriksa koneksi bridge...',
      ibmToggle: 'IBM Quantum Hardware (QPU Fisik)',
      ibmActiveDesc:
        'Aktif: Sirkuit dikompilasi ke ISA (generate_preset_pass_manager) dan dikirim ke QPU fisik IBM via SamplerV2 (membutuhkan IBM_QUANTUM_TOKEN di python_bridge/.env).',
      ibmInactiveDesc:
        'Nonaktif: Eksekusi instan menggunakan simulator lokal Qiskit AerSimulator.',
      ibmAsyncToggle:
        'Kembalikan Job ID seketika (mode asinkron, tidak menunggu antrean QPU)',
      shotsLabel: 'Jumlah Shots Pengukuran',
      shotsUnit: 'shots',
      resultsTitle: 'Hasil Eksekusi Backend',
      tabCounts: 'Distribusi Shots',
      tabPayload: 'HTTP Request / JSON',
      emptyTitle: 'Belum ada eksekusi REST API dijalankan',
      emptyDesc:
        'Klik tombol "Kirim & Eksekusi OpenQASM" untuk mengirim sirkuit ke backend Node.js quantum-circuit atau bridge Python Qiskit.',
      errorTitle: 'Eksekusi Gagal',
      queuedTitle: 'Job Masuk Antrean QPU IBM',
      checkJobBtn: 'Cek Hasil Job IBM',
      checkingJobBtn: 'Memeriksa Job...',
      ibmNoiseNote:
        'Catatan: Eksekusi berjalan pada prosesor kuantum fisik IBM, sehingga derau gate dan readout error perangkat keras terlihat secara nyata.',
      noiseNote:
        'Catatan: Mode QPU Superkonduktor mensimulasikan derau pembacaan dan depolarisasi, sehingga muncul sedikit kemungkinan error pada basis non-ideal seperti |01⟩ dan |10⟩.',
      backends: {
        nodeIdealTitle: 'Node.js Ideal Simulator (quantum-circuit)',
        nodeIdealSub:
          'Eksekusi statevector eksak + sampling multishot tanpa derau pada backend Express.',
        qpuNoisyTitle: 'Simulasi QPU Superkonduktor (Dengan Derau)',
        qpuNoisySub:
          'Menambahkan 1.5% depolarizing noise dan 1.5% readout error seperti perangkat fisik.',
        bridgeTitle: 'Microservice Bridge Eksternal (FastAPI + Qiskit)',
        bridgeSub:
          'Teruskan payload OpenQASM via HTTP POST ke python_bridge/main.py (Qiskit Aer / IBM Runtime).',
      },
    },
    classicalLab: {
      title: 'Perbandingan Logika Klasik (TypeScript) vs. Gerbang Kuantum',
      subtitle:
        'Gerbang kuantum bekerja seperti operator logika yang bersifat reversibel pada amplitudo probabilitas sebelum diukur. Klik tombol pada kartu mana pun untuk langsung memuatnya ke perancang sirkuit di atas.',
      revTitle: 'Mengapa Tidak Ada Gerbang AND Biasa? Uji Komputasi Reversibel',
      revSubtitle:
        'Operasi klasik a && b menghapus informasi (3 kombinasi input berbeda menghasilkan false). Gerbang kuantum wajib memiliki jumlah kabel input dan output yang sama agar selalu dapat dijalankan mundur.',
      pickInput: 'Pilih Kombinasi Input (a, b)',
      simulateInput: (a: number, b: number) =>
        `Simulasikan Input (${a}, ${b}) di Toffoli 3-Qubit`,
      classicalTitle: 'Operator Klasik (a && b)',
      irreversible: 'Irreversibel',
      quantumTitle: 'Gerbang Kuantum Toffoli (CCX)',
      reversible: 'Reversibel 100%',
      output1Bit: 'Output (1 bit):',
      classicalLossZero:
        'Dari output 0 saja, komputer tidak bisa menebak apakah input asalnya (0, 0), (0, 1), atau (1, 0). Informasi asal telah hilang.',
      classicalLossOne:
        'Hanya output 1 yang kebetulan unik berasal dari (1, 1), tetapi secara umum gerbang 2-input → 1-output menghancurkan informasi.',
      quantumPreserved: (t: number) =>
        `Nilai AND disimpan di kabel ke-3 (q2=${t}) sementara q0 dan q1 tetap utuh. Menjalankan CCX sekali lagi pasti mengembalikan keadaan semula.`,
    },
    deck: {
      title: 'Deck Teknis & Panduan Presentasi Portofolio',
      subtitlePrefix:
        '6 slide presentasi lengkap dengan antisipasi tanya jawab juri/interview (tersedia juga di',
      downloadMd: 'Unduh Deck (.md)',
      qaHeader: 'Antisipasi Tanya Jawab Juri / Tech Interview',
      prev: 'Sebelumnya',
      next: 'Berikutnya',
    },
    footer: {
      left: 'KuantumLab — Simulasi Sirkuit Kuantum TypeScript & OpenQASM 2.0',
      right: 'quantum-circuit · Express REST API · Qiskit Bridge Ready',
    },
    autopilot: {
      title: 'Autopilot Runner & Diagnostik AI',
      subtitle:
        'Verifikasi otomatis statevector, fase, balikan U†, OpenQASM 2.0, dan REST API backend tanpa klik manual satu per satu.',
      runBtn: 'Jalankan Autopilot',
      runningBtn: 'Menjalankan Tes...',
      presetsLabel: 'Preset Suite:',
      tabPrompt: 'Input Bahasa Natural (AI)',
      tabJson: 'Editor Data Tes (JSON)',
      promptLabel: 'Tulis Skenario Tes dalam Bahasa Sehari-hari',
      promptPlaceholder:
        'Contoh: Uji 2 qubit: 1) Pasang H, S, T di q[0] lalu U† harus kembali ke |00⟩ 100% fase 0°; 2) Pasang X di q[0] tanpa balikan menghasilkan |01⟩.',
      generateRunBtn: 'Susun & Jalankan via AI',
      generatingBtn: 'Menyusun Skenario...',
      generateOnlyBtn: 'Susun JSON Saja',
      autoAnalyzeLabel: 'Analisis otomatis dengan AI jika ada tes FAIL',
      includeBackendLabel: 'Ikut eksekusi REST API (1024 shots)',
      jsonLabel: 'Payload Suite JSON Terstruktur',
      jsonInvalid: 'Format JSON tidak valid:',
      totalLabel: 'Total',
      passLabel: 'PASS',
      failLabel: 'FAIL',
      emptyTitle: 'Belum ada rangkaian tes dijalankan',
      emptyDesc:
        'Pilih preset suite di atas, tulis skenario dengan AI, atau edit JSON tes lalu klik "Jalankan Autopilot".',
      inspectBtn: 'Muat ke Kanvas',
      analyzeBtn: 'Analisis dengan AI',
      analyzingBtn: 'Menganalisis...',
      aiTitlePrefix: 'Diagnostik AI —',
      aiCausesTitle: 'Dugaan Penyebab',
      aiFixesTitle: 'Rekomendasi Perbaikan',
      aiPending: 'Menunggu hasil analisis AI untuk kasus uji yang gagal...',
      finalBasisLabel: 'Basis akhir',
      phaseLabel: 'Fase',
      backendLabel: 'Backend',
      durationLabel: 'Durasi',
      liveLogLabel: 'Log Eksekusi',
    },
  },
  en: {
    nav: {
      circuit: 'Circuit',
      autopilot: 'Autopilot',
      openqasm: 'OpenQASM',
      restApi: 'REST API',
      deck: 'Deck',
      runBackend: 'Run on Backend',
      running: 'Running...',
    },
    hero: {
      title: 'Quantum Circuit Simulation, Superposition & Entanglement',
      subtitle:
        'Design quantum circuits interactively in TypeScript, inspect step-by-step statevector amplitudes and Bloch spheres, run automated AI Autopilot verification, export to industry-standard OpenQASM 2.0, and execute via REST API on Node.js or a Python Qiskit bridge.',
      qubitUnit: 'Qubits',
      gateUnit: 'Gates',
      languageLabel: 'Language',
    },
    sections: {
      s1Title: '01. Interactive Quantum Circuit Designer (TypeScript)',
      s1Hint: 'Click any wire cell to place a gate or load a preset experiment',
      s2Title: '02. Statevector & Bloch Sphere Visualizations',
      s2Hint: 'Observe the transition from Superposition (Hadamard) to Entanglement (CNOT)',
      sAutopilotTitle: '03. Autopilot Test Runner & AI Diagnostics',
      sAutopilotHint: 'Run automated verification suites from natural language, presets, or JSON test specs',
      s3Title: '04. OpenQASM 2.0 Export & Source Code',
      s3Hint: 'Standard assembly format for Qiskit, Cirq, Amazon Braket, and IBM Quantum',
      s4Title: '05. Cloud / Backend Execution via REST API',
      s4Hint: 'Powered by quantum-circuit on Express and FastAPI + Qiskit',
      s5Title: '06. Classical Logic (TypeScript) Equivalents & Reversibility',
      s5Hint: 'Pauli-X, Hadamard, CNOT, and Toffoli CCX compared with TypeScript operators',
      s6Title: '07. Technical Documentation & Pitch Deck',
      s6Hint: 'Ready for hackathon demos, judge Q&A, and engineering portfolios',
    },
    editor: {
      experiments: 'Experiments:',
      testReversible: 'Test Reversible (U†)',
      testReversibleTitle:
        'Append the unitary inverse (U†) of the circuit to prove quantum computation always reverses back to |0⟩',
      clear: 'Clear',
      palettePrompt:
        'Quantum Gate Palette — pick a gate then click any qubit wire cell',
      pendingControl: (qubits: string[], step: number, nextRole: string) =>
        `Control selected on ${qubits.join(', ')} (Step ${step}) — click ${nextRole} in the same column`,
      roleTarget: 'target qubit',
      roleSecondControl: '2nd control qubit',
      requiresMinQubits: (desc: string, min: number) =>
        `${desc} (requires at least ${min} qubits)`,
      rotationAngle: (gate: string) => `Rotation Angle θ (${gate}):`,
      addColumn: 'Column',
      addColumnTitle: 'Add step column',
      resetToZero: 'Initial |0⟩',
      inspectStep: 'Inspect Step:',
      endianNotePrefix: 'Bitstring convention:',
      endianNoteSuffix: '(Qiskit & OpenQASM 2.0 standard)',
      eraseLabel: 'Erase',
    },
    stateViz: {
      title: 'Step-by-Step Quantum State Evolution',
      superpositionActive: '● Superposition Active',
      singleBasis: '○ Single Basis State',
      entangled: (bits: string) => `● Entangled (${bits} ebit)`,
      notEntangled: '○ Separable (Unentangled)',
      probTitle: 'Basis Probability Distribution',
      statesCount: (q: number, dim: number) => `2^${q} = ${dim} states`,
      probFootnote:
        'Probabilities are computed exactly from the squared magnitude of complex amplitudes |α|².',
      svTitle: 'Statevector & Complex Phase',
      colBasis: 'Basis',
      colAmp: 'Amplitude (α)',
      colProb: 'Probability',
      colPhase: 'Phase',
      blochTitle: 'Reduced Bloch Spheres per Qubit',
      blochHint:
        'When two qubits are entangled, each reduced Bloch vector shrinks to the sphere origin (purity Tr(ρ²) = 0.50).',
      blochStates: {
        superposition: 'Superposition',
        fullEntangled: 'Maximally Entangled',
        partialEntangled: 'Partially Entangled',
        basis0: 'Basis |0⟩',
        basis1: 'Basis |1⟩',
        equator: 'Superposition Equator',
      },
    },
    qasmPanel: {
      title: 'Code Export & OpenQASM 2.0',
      subtitle:
        'Two-way synchronization across the visual circuit, TypeScript quantum-circuit, OpenQASM 2.0, and the Python Qiskit bridge.',
      tabQasm: 'OpenQASM 2.0',
      tabTs: 'TypeScript',
      tabPy: 'Qiskit Bridge (Python)',
      parseErrPrefix: 'Failed to parse OpenQASM:',
      applyToCircuit: 'Apply OpenQASM to Circuit',
      downloadQasm: 'Download .qasm',
      copyCode: 'Copy Code',
      copied: 'Copied',
    },
    cloudPanel: {
      title: 'REST API Backend Execution',
      subtitlePrefix: 'Send the OpenQASM 2.0 payload to',
      subtitleSuffix: 'for execution on a backend engine.',
      runBtn: 'Send & Execute OpenQASM',
      runningBtn: 'Executing...',
      targetTitle: 'Execution Target Engine',
      selectedBadge: 'Selected',
      bridgeUrlLabel: 'Python Bridge Endpoint URL (FastAPI + Qiskit)',
      checkStatus: 'Check Status',
      checkingMsg: 'Checking bridge connection...',
      ibmToggle: 'IBM Quantum Hardware (Physical QPU)',
      ibmActiveDesc:
        'Active: Circuit is compiled to ISA (generate_preset_pass_manager) and sent to a physical IBM QPU via SamplerV2 (requires IBM_QUANTUM_TOKEN in python_bridge/.env).',
      ibmInactiveDesc:
        'Inactive: Instant execution on the local Qiskit AerSimulator.',
      ibmAsyncToggle:
        'Return Job ID immediately (async queue mode without blocking)',
      shotsLabel: 'Measurement Shots',
      shotsUnit: 'shots',
      resultsTitle: 'Backend Execution Result',
      tabCounts: 'Shot Distribution',
      tabPayload: 'HTTP Request / JSON',
      emptyTitle: 'No REST API execution run yet',
      emptyDesc:
        'Click "Send & Execute OpenQASM" to run the circuit on the Node.js quantum-circuit backend or the Python Qiskit bridge.',
      errorTitle: 'Execution Failed',
      queuedTitle: 'Job Queued on IBM QPU',
      checkJobBtn: 'Check IBM Job Result',
      checkingJobBtn: 'Checking Job...',
      ibmNoiseNote:
        'Note: Executed on a physical IBM Quantum processor, so natural hardware gate and readout errors appear in the measured counts.',
      noiseNote:
        'Note: Superconducting QPU mode simulates depolarizing and readout errors, introducing small counts on non-ideal basis states such as |01⟩ and |10⟩.',
      backends: {
        nodeIdealTitle: 'Node.js Ideal Simulator (quantum-circuit)',
        nodeIdealSub:
          'Exact statevector simulation + noiseless multishot sampling on the Express backend.',
        qpuNoisyTitle: 'Simulated Superconducting QPU (Noisy)',
        qpuNoisySub:
          'Injects 1.5% depolarizing gate noise and 1.5% readout error like physical hardware.',
        bridgeTitle: 'External Microservice Bridge (FastAPI + Qiskit)',
        bridgeSub:
          'Forwards the OpenQASM payload via HTTP POST to python_bridge/main.py (Qiskit Aer / IBM Runtime).',
      },
    },
    classicalLab: {
      title: 'Classical Logic (TypeScript) vs. Quantum Gates',
      subtitle:
        'Quantum gates act as reversible operators over probability amplitudes prior to measurement. Click any card button to load that experiment directly into the circuit designer above.',
      revTitle: 'Why Is There No Plain AND Gate? Reversible Computing Test',
      revSubtitle:
        'Classical a && b erases information (3 distinct input pairs collapse to false). Quantum gates must preserve equal input and output wire counts so computation can always run backward.',
      pickInput: 'Choose Input Pair (a, b)',
      simulateInput: (a: number, b: number) =>
        `Simulate Input (${a}, ${b}) on 3-Qubit Toffoli`,
      classicalTitle: 'Classical Operator (a && b)',
      irreversible: 'Irreversible',
      quantumTitle: 'Quantum Toffoli Gate (CCX)',
      reversible: '100% Reversible',
      output1Bit: 'Output (1 bit):',
      classicalLossZero:
        'From output 0 alone, a computer cannot tell whether the input was (0, 0), (0, 1), or (1, 0). Original input information is erased.',
      classicalLossOne:
        'Only output 1 uniquely maps back to (1, 1); in general, 2-input → 1-output logic destroys information.',
      quantumPreserved: (t: number) =>
        `The AND result is written to the 3rd wire (q2=${t}) while q0 and q1 stay intact. Applying CCX a second time restores the original state.`,
    },
    deck: {
      title: 'Technical Pitch Deck & Portfolio Guide',
      subtitlePrefix:
        '6 presentation slides with judge and technical interview Q&A prep (also stored at',
      downloadMd: 'Download Deck (.md)',
      qaHeader: 'Judge / Tech Interview Q&A Prep',
      prev: 'Previous',
      next: 'Next',
    },
    footer: {
      left: 'KuantumLab — TypeScript Quantum Circuit Simulator & OpenQASM 2.0',
      right: 'quantum-circuit · Express REST API · Qiskit Bridge Ready',
    },
    autopilot: {
      title: 'Autopilot Runner & AI Diagnostics',
      subtitle:
        'Automated verification of statevector, phase, U† reversibility, OpenQASM 2.0, and backend REST API without manual step-by-step clicks.',
      runBtn: 'Run Autopilot',
      runningBtn: 'Running Suite...',
      presetsLabel: 'Preset Suites:',
      tabPrompt: 'Natural Language Input (AI)',
      tabJson: 'Test Data Editor (JSON)',
      promptLabel: 'Describe Your Test Scenario in Plain Language',
      promptPlaceholder:
        'Example: Test 2 qubits: 1) Apply H, S, T on q[0] then U† should return to |00⟩ 100% phase 0°; 2) Apply X on q[0] without inverse gives |01⟩.',
      generateRunBtn: 'Generate & Run with AI',
      generatingBtn: 'Generating Suite...',
      generateOnlyBtn: 'Generate JSON Only',
      autoAnalyzeLabel: 'Auto-analyze FAIL cases with AI',
      includeBackendLabel: 'Execute REST API backend (1024 shots)',
      jsonLabel: 'Structured Test Suite JSON',
      jsonInvalid: 'Invalid JSON format:',
      totalLabel: 'Total',
      passLabel: 'PASS',
      failLabel: 'FAIL',
      emptyTitle: 'No autopilot test suite run yet',
      emptyDesc:
        'Select a preset suite above, describe a test in natural language for AI, or edit the JSON and click "Run Autopilot".',
      inspectBtn: 'Load on Canvas',
      analyzeBtn: 'Analyze with AI',
      analyzingBtn: 'Analyzing...',
      aiTitlePrefix: 'AI Diagnostics —',
      aiCausesTitle: 'Suspected Causes',
      aiFixesTitle: 'Recommended Fixes',
      aiPending: 'Waiting for AI diagnostic analysis on failed test case...',
      finalBasisLabel: 'Final basis',
      phaseLabel: 'Phase',
      backendLabel: 'Backend',
      durationLabel: 'Duration',
      liveLogLabel: 'Execution Log',
    },
  },
} as const;
