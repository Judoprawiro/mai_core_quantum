import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Download } from 'lucide-react';
import { UI_COPY, useLanguage } from '../lib/i18n';

interface DeckSlide {
  number: string;
  category: string;
  title: string;
  summary: string;
  bullets: string[];
  highlightLabel: string;
  highlightValue: string;
  judgeQuestion: string;
  judgeAnswer: string;
}

const DECK_SLIDES_ID: DeckSlide[] = [
  {
    number: '01 / 06',
    category: 'Masalah & Nilai',
    title: 'Menjembatani Engineer TypeScript ke Komputasi Kuantum Nyata',
    summary:
      'Sebagian besar developer web sulit memasuki komputasi kuantum karena teori aljabar linear terpisah dari lingkungan eksekusi Python/Qiskit, dan logika klasik bersifat irreversibel.',
    bullets: [
      'Menghubungkan intuisi operator TypeScript (!bit, Math.random, if-else, &&) dengan gerbang uniter reversibel (X, H, CX, CCX).',
      'Menghilangkan hambatan setup awal: merancang sirkuit langsung di browser lalu mengekspornya ke OpenQASM 2.0.',
      'Menyediakan jalur produksi dari prototipe visual hingga eksekusi di Qiskit AerSimulator dan IBM Quantum Runtime.',
    ],
    highlightLabel: 'Dampak Utama',
    highlightValue: '0 Setup di Browser · Standar Industri OpenQASM',
    judgeQuestion:
      'Mengapa tidak langsung memakai Jupyter Notebook dan Qiskit saja?',
    judgeAnswer:
      'Jupyter tidak memberi inspeksi matriks densitas tereduksi per langkah secara real-time maupun jembatan konseptual langsung bagi developer TypeScript. KuantumLab tetap mengekspor OpenQASM 2.0 yang 100% kompatibel dengan Qiskit.',
  },
  {
    number: '02 / 06',
    category: 'Arsitektur Sistem',
    title: 'Pipeline 3-Lapis: Visual Builder → OpenQASM 2.0 → REST API',
    summary:
      'Setiap gerbang di grid React disimulasikan secara eksak di klien dan diserialisasi ke OpenQASM 2.0 untuk dijalankan di backend Node.js atau Python.',
    bullets: [
      'Lapisan 1 (Client TS): Simulator matriks kompleks 2^n dimensi, kalkulator Bola Bloch, dan parser/exporter OpenQASM dua arah.',
      'Lapisan 2 (Express API): Endpoint POST /api/quantum/execute dengan package quantum-circuit dan profil noise QPU superkonduktor.',
      'Lapisan 3 (Python Bridge): Microservice FastAPI (python_bridge/main.py) dengan Qiskit Aer / BasicSimulator & opsi IBM Quantum Runtime.',
    ],
    highlightLabel: 'Keamanan & Validasi',
    highlightValue: 'Batas Qubit · Sanitasi URL · Timeout Guard',
    judgeQuestion:
      'Bagaimana backend menjaga keamanan dan stabilitas saat menerima OpenQASM bebas?',
    judgeAnswer:
      'Express melakukan validasi tipe payload, membatasi jumlah shots (1–10.000) dan qubit (1–8 di Node, 1–16 di Python), memvalidasi skema URL bridge (http/https), serta memakai AbortController timeout tanpa eval kode.',
  },
  {
    number: '03 / 06',
    category: 'Matematika & Visualisasi',
    title: 'Inspeksi Statevector, Fase Kompleks, & Bola Bloch Tereduksi',
    summary:
      'Untuk menangkap fenomena entanglement secara geometris, setiap qubit dihitung dari matriks densitas tereduksi ρ_k = Tr_{j≠k}(|ψ⟩⟨ψ|) pada setiap langkah sirkuit.',
    bullets: [
      'Superposisi Murni (H): Vektor Bloch q[0] bergerak ke ekuator |+⟩ dengan purity Tr(ρ²) = 1.00.',
      'Entanglement (H + CX): Vektor Bloch kedua qubit menyusut ke pusat bola (0,0,0), purity turun ke 0.50, dan entropy naik ke 1.00 ebit.',
      'Roda Fase Kompleks: Memperlihatkan pembalikan fase 180° (amplitudo negatif) pada Oracle Grover yang tidak terlihat dari histogram probabilitas biasa.',
    ],
    highlightLabel: 'Presisi Matematis',
    highlightValue: 'Partial Trace ρ_k · Purity Tr(ρ²) · Entropy',
    judgeQuestion:
      'Bagaimana membuktikan visualisasi Bola Bloch tidak sekadar animasi dekoratif?',
    judgeAnswer:
      'Koordinat (x, y, z) dihitung eksak dari elemen off-diagonal dan diagonal matriks densitas tereduksi ρ_k pada statevector langkah aktif. Saat Bell State terbentuk, kedua qubit otomatis terukur memiliki purity 0.50 dan entropy 1.00 ebit.',
  },
  {
    number: '04 / 06',
    category: 'Algoritma & Reversibilitas',
    title: 'Grover Search, Quantum Teleportation, & Bukti Reversibel (U†)',
    summary:
      'Aplikasi memuat eksperimen algoritmik siap uji untuk memverifikasi interferensi konstruktif, transfer keadaan kuantum, dan hukum kekekalan informasi.',
    bullets: [
      'Grover’s Search (|11⟩): Oracle CZ menandai |11⟩ dengan fase 180° di L2, lalu Diffuser mengamplifikasinya menjadi 100% dalam 1 iterasi.',
      'Quantum Teleportation (3 Qubit): Mentransfer state ry(pi/3) dari Alice q[0] ke Bob q[2] (P(|1⟩) = 25.0%) menggunakan prinsip deferred measurement.',
      'Tombol Uji Reversibel (U†) & Toffoli (CCX): Membalik seluruh sirkuit uniter kembali 100% ke |0…0⟩ dan membandingkannya dengan operator klasik AND yang menghapus informasi.',
    ],
    highlightLabel: 'Eksperimen Terverifikasi',
    highlightValue: '8 Preset · Statevector & Multishot Match',
    judgeQuestion:
      'Mengapa Quantum Teleportation di sini berjalan di OpenQASM 2.0 tanpa pengukuran di tengah sirkuit?',
    judgeAnswer:
      'Sirkuit memakai Deferred Measurement Principle: koreksi bersyarat klasik digantikan gerbang koheren CX dan CZ sebelum pengukuran akhir. Secara matematis hasilnya identik untuk q[2] dan kompatibel dengan seluruh backend OpenQASM 2.0.',
  },
  {
    number: '05 / 06',
    category: 'Skrip Demo 3 Menit',
    title: 'Alur Demonstrasi Live untuk Juri Kompetisi & Tech Interview',
    summary:
      'Struktur demo empat babak ini dirancang agar kekuatan konsep fisika dan arsitektur full-stack terlihat jelas dalam waktu tiga menit.',
    bullets: [
      '0:00–0:45 (Bell State): Klik L1 → L2 dan tunjukkan vektor Bloch menyusut ke pusat saat CNOT menciptakan entanglement.',
      '0:45–1:30 (Grover & Teleportation): Muat Grover (tunjukkan fase 180° di L2) lalu Teleportation (verifikasi q[2] = 25.0% |1⟩).',
      '1:30–2:15 (Reversibilitas): Klik Uji Reversibel (U†) lalu tunjukkan tabel Toffoli CCX vs operator klasik a && b.',
      '2:15–3:00 (REST API & Qiskit): Bandingkan hasil Mode Ideal, Mode QPU Berderau (error ~3%), dan Microservice Python FastAPI.',
    ],
    highlightLabel: 'Format Presentasi',
    highlightValue: '3 Menit · 100% Interaktif Live',
    judgeQuestion:
      'Bagaimana cara menunjukkan kesiapan hardware fisik saat presentasi offline tanpa antrean cloud?',
    judgeAnswer:
      'Gunakan target ke-2 (Simulasi QPU Superkonduktor) untuk menunjukkan efek noise nyata pada hasil Bell State, lalu tunjukkan Cek Status Bridge ke FastAPI Qiskit lokal beserta opsi toggle IBM Quantum Runtime.',
  },
  {
    number: '06 / 06',
    category: 'Skalabilitas & Roadmap',
    title: 'Batasan Komputasi Statevector & Arsitektur Ekstensi',
    summary:
      'Desain arsitektur memisahkan antarmuka interaktif berlatensi nol dari backend komputasi berat agar tetap responsif sekaligus siap berkembang.',
    bullets: [
      'Kompleksitas Memori: Simulasi statevector membutuhkan memori O(2^n); antarmuka membatasi 1–4 qubit (16 basis) untuk respons <5ms di browser.',
      'Delegasi Skala Besar: Sirkuit yang lebih dalam atau eksekusi ribuan shots diteruskan lewat OpenQASM 2.0 ke FastAPI + Qiskit Aer (C++) atau QPU IBM.',
      'Roadmap Berikutnya: Dukungan OpenQASM 3.0 real-time classical feedback, transpilasi topologi qubit fisik (coupling map), dan estimasi gate fidelity.',
    ],
    highlightLabel: 'Kompleksitas Terkelola',
    highlightValue: 'Client 1–4Q · Node 1–8Q · Bridge 1–16Q',
    judgeQuestion:
      'Apa bottleneck utama jika jumlah qubit dinaikkan menjadi 20 atau 30 qubit?',
    judgeAnswer:
      'Vektor keadaan kompleks 30 qubit butuh 2^30 × 16 byte (~17 GB RAM) sehingga tidak layak di browser. Karena arsitektur kami memakai kontrak OpenQASM 2.0 via REST API, beban komputasi bisa langsung dipindahkan ke server Qiskit Aer GPU atau QPU fisik tanpa mengubah frontend.',
  },
];

const DECK_SLIDES_EN: DeckSlide[] = [
  {
    number: '01 / 06',
    category: 'Problem & Value',
    title: 'Bridging TypeScript Engineers to Real Quantum Computing',
    summary:
      'Most web developers struggle to enter quantum computing because linear algebra theory is disconnected from Python/Qiskit execution environments, and classical logic is irreversible.',
    bullets: [
      'Connects TypeScript operator intuition (!bit, Math.random, if-else, &&) directly to reversible unitary gates (X, H, CX, CCX).',
      'Zero setup friction: design circuits in the browser and export standard OpenQASM 2.0 immediately.',
      'Provides a production path from visual prototyping to Qiskit AerSimulator and IBM Quantum Runtime hardware.',
    ],
    highlightLabel: 'Core Impact',
    highlightValue: 'Zero Browser Setup · Industry-Standard OpenQASM',
    judgeQuestion: 'Why not just use Jupyter Notebook and Qiskit directly?',
    judgeAnswer:
      'Jupyter lacks real-time step-by-step reduced density matrix inspection and an interactive bridge from classical TypeScript logic to unitary circuits. KuantumLab still exports 100% Qiskit-compatible OpenQASM 2.0.',
  },
  {
    number: '02 / 06',
    category: 'System Architecture',
    title: '3-Tier Pipeline: Visual Builder → OpenQASM 2.0 → REST API',
    summary:
      'Every gate placed on the React grid is simulated exactly on the client and serialized to OpenQASM 2.0 for execution on Node.js or Python backends.',
    bullets: [
      'Layer 1 (Client TS): 2^n complex statevector engine, Bloch sphere calculator, and two-way OpenQASM parser/exporter.',
      'Layer 2 (Express API): POST /api/quantum/execute backed by quantum-circuit plus a noisy superconducting QPU profile.',
      'Layer 3 (Python Bridge): FastAPI microservice (python_bridge/main.py) running Qiskit Aer / BasicSimulator and optional IBM Quantum Runtime.',
    ],
    highlightLabel: 'Security & Validation',
    highlightValue: 'Qubit Bounds · URL Sanitization · Timeout Guard',
    judgeQuestion:
      'How does the backend stay safe and reliable when accepting arbitrary OpenQASM strings?',
    judgeAnswer:
      'Express validates payload types, clamps shots (1–10,000) and qubits (1–8 on Node, 1–16 on Python), sanitizes bridge URLs (http/https only), and enforces AbortController timeouts without ever using eval.',
  },
  {
    number: '03 / 06',
    category: 'Math & Visualization',
    title: 'Statevector, Complex Phase, & Reduced Bloch Spheres',
    summary:
      'To depict entanglement geometrically, each qubit is computed from its exact reduced density matrix ρ_k = Tr_{j≠k}(|ψ⟩⟨ψ|) at every step.',
    bullets: [
      'Pure Superposition (H): q[0] Bloch vector sits on the |+⟩ equator with purity Tr(ρ²) = 1.00.',
      'Entanglement (H + CX): Both reduced Bloch vectors shrink to the origin (0,0,0), purity drops to 0.50, and entropy rises to 1.00 ebit.',
      'Complex Phase Wheel: Reveals the 180° phase flip (negative amplitude) in Grover’s Oracle that probability histograms alone hide.',
    ],
    highlightLabel: 'Mathematical Rigor',
    highlightValue: 'Partial Trace ρ_k · Purity Tr(ρ²) · Entropy',
    judgeQuestion:
      'How do you prove the Bloch spheres are mathematically real rather than decorative?',
    judgeAnswer:
      'Coordinates (x, y, z) are derived directly from the off-diagonal and diagonal elements of the reduced density matrix ρ_k at the active step. In a Bell State, both qubits automatically report purity 0.50 and entropy 1.00 ebit.',
  },
  {
    number: '04 / 06',
    category: 'Algorithms & Reversibility',
    title: 'Grover Search, Quantum Teleportation, & Unitary Inverse (U†)',
    summary:
      'Includes ready-to-run algorithmic presets demonstrating constructive interference, quantum state transfer, and information conservation.',
    bullets: [
      'Grover’s Search (|11⟩): CZ Oracle marks |11⟩ with a 180° phase at Step 2, and the Diffuser amplifies |11⟩ to 100% in 1 iteration.',
      'Quantum Teleportation (3 Qubits): Transfers ry(pi/3) from Alice q[0] to Bob q[2] (P(|1⟩) = 25.0%) via deferred measurement.',
      'Test Reversible (U†) & Toffoli (CCX): Reverses any unitary circuit 100% back to |0…0⟩ and contrasts it with irreversible classical AND.',
    ],
    highlightLabel: 'Verified Presets',
    highlightValue: '8 Presets · Exact Statevector & Shot Match',
    judgeQuestion:
      'How does Quantum Teleportation run in OpenQASM 2.0 without mid-circuit classical feed-forward?',
    judgeAnswer:
      'It applies the Deferred Measurement Principle: classical conditional gates are replaced with coherent CX and CZ gates prior to final measurement. Mathematically, q[2] reconstructs the identical state across all OpenQASM 2.0 backends.',
  },
  {
    number: '05 / 06',
    category: '3-Minute Demo Script',
    title: 'Live Walkthrough Flow for Hackathon Judges & Tech Interviews',
    summary:
      'Follow this four-part sequence to showcase both quantum physics clarity and full-stack systems engineering in three minutes.',
    bullets: [
      '0:00–0:45 (Bell State): Step L1 → L2 to show Bloch vectors collapsing to the center as CNOT creates entanglement.',
      '0:45–1:30 (Grover & Teleportation): Load Grover (show 180° phase at L2) then Teleportation (verify q[2] = 25.0% |1⟩).',
      '1:30–2:15 (Reversibility): Click Test Reversible (U†) and compare Toffoli CCX against information-erasing a && b.',
      '2:15–3:00 (REST API & Qiskit): Compare Ideal Mode, Noisy QPU (~3% error), and the FastAPI Qiskit Bridge.',
    ],
    highlightLabel: 'Presentation Format',
    highlightValue: '3 Minutes · 100% Live Interactive',
    judgeQuestion:
      'How do you demonstrate physical QPU readiness during an offline demo without cloud queues?',
    judgeAnswer:
      'Use Target 2 (Simulated Superconducting QPU) to show realistic depolarizing and readout noise on a Bell State, then click Check Status on the local FastAPI Qiskit bridge showing the IBM Quantum Runtime toggle.',
  },
  {
    number: '06 / 06',
    category: 'Scalability & Roadmap',
    title: 'Statevector Scaling Boundaries & Extension Architecture',
    summary:
      'The architecture cleanly separates a zero-latency interactive frontend from heavy compute backends so the UI stays fast while scaling.',
    bullets: [
      'Memory Complexity: Statevector simulation scales as O(2^n); the UI caps interactive circuits at 1–4 qubits (16 basis states) for <5ms responsiveness.',
      'Backend Delegation: Deeper circuits and higher shot counts offload via OpenQASM 2.0 to FastAPI + Qiskit Aer (C++) or IBM QPUs.',
      'Next Roadmap: OpenQASM 3.0 mid-circuit classical control, physical qubit coupling-map transpilation, and gate fidelity estimation.',
    ],
    highlightLabel: 'Managed Complexity',
    highlightValue: 'Client 1–4Q · Node 1–8Q · Bridge 1–16Q',
    judgeQuestion:
      'What is the main bottleneck if users try to simulate 20 or 30 qubits?',
    judgeAnswer:
      'A 30-qubit complex statevector requires 2^30 × 16 bytes (~17 GB RAM), which is infeasible in browser memory. Because our architecture communicates via OpenQASM 2.0 over REST, execution seamlessly offloads to GPU-accelerated Qiskit Aer or physical QPUs with zero frontend changes.',
  },
];

export const PitchDeckSection: React.FC = () => {
  const { lang } = useLanguage();
  const copy = UI_COPY[lang].deck;
  const slides = lang === 'en' ? DECK_SLIDES_EN : DECK_SLIDES_ID;

  const [slideIdx, setSlideIdx] = useState<number>(0);
  const slide = slides[slideIdx];

  const handleDownloadMarkdown = () => {
    const header =
      lang === 'en'
        ? '# KuantumLab — Technical Pitch Deck & Documentation'
        : '# KuantumLab — Pitch Deck & Dokumentasi Teknis';
    const qaLabel =
      lang === 'en' ? 'Judge Q&A' : 'Tanya Jawab Juri';

    const markdownExport = `${header}\n\n${slides
      .map(
        (s) => `## Slide ${s.number} — ${s.title} (${s.category})

${s.summary}

${s.bullets.map((b) => `- ${b}`).join('\n')}

**${s.highlightLabel}:** ${s.highlightValue}

**${qaLabel} — ${s.judgeQuestion}**
${s.judgeAnswer}
`
      )
      .join('\n---\n\n')}`;

    const blob = new Blob([markdownExport], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kuantumlab-pitch-deck-${lang}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div id="deck-teknis" className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {copy.title}
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            {copy.subtitlePrefix}{' '}
            <span className="font-mono text-slate-800">docs/PITCH_DECK.md</span>).
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadMarkdown}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{copy.downloadMd}</span>
        </button>
      </div>

      {/* Slide Stage */}
      <div className="mt-5 border border-slate-200 rounded-xl bg-slate-50/50 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-500">
            <span className="font-semibold text-sky-700">{slide.number}</span>
            <span aria-hidden="true">·</span>
            <span>{slide.category}</span>
          </div>

          <div className="text-xs font-mono text-slate-600">
            <span className="text-slate-400 mr-1.5">{slide.highlightLabel}:</span>
            <span className="font-semibold text-slate-900">{slide.highlightValue}</span>
          </div>
        </div>

        <div className="space-y-2.5 max-w-3xl">
          <h4 className="text-xl font-bold text-slate-900 text-balance">
            {slide.title}
          </h4>
          <p className="text-sm text-slate-600 leading-relaxed">
            {slide.summary}
          </p>
        </div>

        <ul className="space-y-2 pt-3 border-t border-slate-200/80">
          {slide.bullets.map((point, idx) => (
            <li
              key={idx}
              className="flex items-start gap-3 text-xs sm:text-sm text-slate-700 leading-relaxed"
            >
              <span className="font-mono text-xs font-semibold text-sky-700 mt-0.5 tabular-nums">
                0{idx + 1}.
              </span>
              <span>{point}</span>
            </li>
          ))}
        </ul>

        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-1.5">
          <div className="text-[11px] font-mono font-semibold text-slate-500">
            {copy.qaHeader}
          </div>
          <div className="text-xs sm:text-sm font-semibold text-slate-900">
            &ldquo;{slide.judgeQuestion}&rdquo;
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            {slide.judgeAnswer}
          </p>
        </div>
      </div>

      {/* Slide Controls */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {slides.map((s, idx) => (
            <button
              key={s.number}
              type="button"
              onClick={() => setSlideIdx(idx)}
              className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded-md border transition-colors cursor-pointer ${
                idx === slideIdx
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {idx + 1}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={slideIdx === 0}
            onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>{copy.prev}</span>
          </button>
          <button
            type="button"
            disabled={slideIdx === slides.length - 1}
            onClick={() => setSlideIdx((i) => Math.min(slides.length - 1, i + 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{copy.next}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
