# KuantumLab v2.0 — Simulator Sirkuit Kuantum, AI Autopilot, OpenQASM 2.0 & Qiskit Bridge

> 📖 **[Read in English](README%20English%20Version.md)** · Bagian dari repositori **`mai_core_quantum`** (MAI Core Quantum): implementasi **KuantumLab v2.0** sebagai antarmuka laboratorium komputasi kuantum interaktif.

Laboratorium interaktif berbasis **React + TypeScript** dan **Express** (mendukung antarmuka dwibahasa **Indonesia & English**) untuk merancang sirkuit kuantum, mengamati evolusi statevector serta Bola Bloch langkah demi langkah, menguji sirkuit secara otomatis menggunakan **AI Autopilot & Diagnostik Gemini**, mengekspor sirkuit ke standar industri **OpenQASM 2.0**, dan mengeksekusinya melalui **REST API** (simulator Node.js `quantum-circuit`, simulasi QPU berderau, atau microservice Python **FastAPI + Qiskit**).

## 📸 Tampilan Antarmuka (Bilingual: Indonesia & English)

| Perancang Sirkuit, Statevector & Bola Bloch | Autopilot Test Runner AI & OpenQASM 2.0 |
| :---: | :---: |
| ![KuantumLab Circuit & Statevector Visualizer](docs/screenshots/kuantumlab-circuit-visualizer.png) | ![KuantumLab Autopilot & OpenQASM 2.0](docs/screenshots/kuantumlab-autopilot-openqasm.png) |
| *Sirkuit interaktif (01), evolusi statevector & Bola Bloch tereduksi (02)* | *Autopilot Test Runner + selector engine (03) & ekspor OpenQASM 2.0 (04)* |

| REST API 3-Tier & Padanan Logika TypeScript | Pitch Deck Teknis & Bridge Python FastAPI + Qiskit |
| :---: | :---: |
| ![KuantumLab REST API & TypeScript Logic](docs/screenshots/kuantumlab-rest-api-deck.png) | ![KuantumLab Pitch Deck](docs/screenshots/kuantumlab-pitch-deck.png) |
| *Eksekusi REST API 3-tier (05) & perbandingan logika klasik TypeScript (06)* | *Deck teknis portofolio 6 slide (07) — siap presentasi & unduh `.md`* |

<details>
<summary>📷 Lihat respons live <strong>FastAPI + Qiskit Aer Bridge</strong> (<code>POST /execute</code> 200 OK)</summary>

![KuantumLab Qiskit OpenQASM Bridge](docs/screenshots/kuantumlab-qiskit-bridge.png)

</details>

---

## Fitur Utama

1. **Perancang Sirkuit Kuantum Interaktif (1–4 Qubit)**
   - Palet gerbang lengkap: `H`, `X`, `Y`, `Z`, `S`, `T`, `RX(θ)`, `RY(θ)`, `RZ(θ)`, `CX` (CNOT), `CZ`, `SWAP`, `CCX` (Toffoli 3-qubit), dan `Measure`.
   - Tombol **Uji Reversibel (`U†`)** untuk menambahkan invers uniter secara otomatis (`S → S†`, `T → T†`, `R(θ) → R(-θ)`) sekaligus melebarkan kolom kanvas secara otomatis (tanpa batas 32 kolom tombol manual `+ Kolom`), memverifikasi setiap rangkaian gerbang uji dapat dikembalikan secara uniter ke `|0…0⟩`.
2. **Visualisasi Statevector & Bola Bloch per Langkah**
   - Timeline scrubbing (`Awal` → `Langkah 1..N`) untuk melihat perubahan dari basis tunggal ke superposisi lalu entanglement.
   - Histogram probabilitas basis `|ket⟩`, tabel amplitudo kompleks (`α = a + bi`) beserta indikator fase, serta Bola Bloch tereduksi per qubit (`purity Tr(ρ²)` dan `entanglement entropy`).
3. **Autopilot Test Runner & Diagnostik AI (`v2.0`)**
   - **Input Bahasa Natural (Gemini AI)**: Tulis skenario uji dalam Bahasa Indonesia/Inggris, lalu AI otomatis menyusunnya menjadi suite JSON siap jalan (`POST /api/ai/parse-test-suite`).
   - **Suite Terstruktur & Eksekusi Otomatis**: Menjalankan siklus `reset → pasang gerbang → U† → verifikasi statevector & fase → cek OpenQASM 2.0 → eksekusi REST API` untuk preset bawaan maupun JSON kustom.
   - **Diagnostik Kegagalan Otomatis**: Setiap kasus `FAIL` otomatis dikirim ke endpoint analisis Gemini (`POST /api/ai/analyze-failure`) untuk menyoroti urutan `U†`, sudut adjoint, sisa fase, dan rekomendasi perbaikan.
4. **Sinkronisasi OpenQASM 2.0 & Kode Sumber Dua Arah**
   - Menghasilkan kode **OpenQASM 2.0**, skrip **TypeScript** (`import QuantumCircuit from 'quantum-circuit'`), dan kode **Python FastAPI + Qiskit** secara langsung.
   - Sunting kode OpenQASM 2.0 secara manual lalu terapkan kembali ke sirkuit visual atau unduh sebagai file `.qasm`.
5. **Eksekusi REST API 3-Tier (`POST /api/quantum/execute`)**
   - **Node.js Ideal Simulator**: Eksekusi eksak + multishot sampling menggunakan `quantum-circuit`.
   - **Simulasi QPU Superkonduktor**: Menambahkan 1.5% depolarizing noise dan 1.5% readout error seperti perangkat keras fisik.
   - **Microservice Bridge Eksternal (FastAPI + Qiskit)**: Meneruskan OpenQASM ke `python_bridge/main.py` untuk dijalankan di `AerSimulator` lokal atau **IBM Quantum Runtime**.
6. **Laboratorium Perbandingan Logika Klasik (TypeScript) & Deck Teknis**
   - Membandingkan `!bit`, `Math.random() < 0.5`, `if (c) target = !target`, dan `a && b` (irreversibel) terhadap gerbang kuantum reversibel.
   - Dilengkapi **Deck Teknis** interaktif (6 slide) yang dapat diunduh sebagai `.md` atau dibaca di `docs/PITCH_DECK.md`.

---

## Eksperimen Bawaan

- **Bell State (`|Φ+⟩`)** — `H(q0)` + `CNOT(q0, q1)` menghasilkan ~50% `|00⟩` dan ~50% `|11⟩`.
- **Superposisi Tunggal (`H`)** — `H(q0)` tanpa entanglement.
- **GHZ State (3 Qubit)** — Entanglement penuh 3 qubit (`50% |000⟩`, `50% |111⟩`).
- **Interferensi Kuantum (`H-Z-H`)** & **Double Hadamard (`H → H`)** — Demonstrasi interferensi konstruktif/destruktif.
- **Toffoli AND Reversibel (`CCX`)** — Gerbang 3-qubit yang menjaga informasi input tetap utuh.
- **Grover's Search (`|11⟩`)** — Oracle (`CZ`) + Diffuser menemukan target `|11⟩` dengan probabilitas `100%` dalam 1 iterasi.
- **Quantum Teleportation (3 Qubit)** — Mentransfer state rahasia `ry(pi/3)` (`25% |1⟩`) dari `q[0]` ke `q[2]` via pasangan Bell `q[1]-q[2]`.

---

## Struktur Proyek

```text
├── api/
│   └── index.ts                     # Entrypoint Serverless Function Vercel untuk semua route /api/*
├── server.ts                        # Server Express + Vite middleware + REST API kuantum & AI rate limit
├── vercel.json                      # Konfigurasi routing Vercel (/api/* & SPA fallback)
├── LICENSE                          # Lisensi MIT
├── src/
│   ├── App.tsx                      # Tata letak utama & orkestrasi alur simulasi
│   ├── lib/
│   │   ├── i18n.tsx                 # Konteks bahasa & kamus dwibahasa (Indonesia / English)
│   │   ├── autopilotRunner.ts       # Engine Autopilot JSON, adapter sirkuit, & klien AI diagnostik
│   │   └── quantumEngine.ts         # Engine statevector TS, Bloch vector, & OpenQASM parser/exporter
│   └── components/
│       ├── CircuitEditor.tsx        # Grid sirkuit interaktif, palet gerbang, & preset
│       ├── StateVisualizations.tsx  # Histogram probabilitas, statevector, & timeline langkah
│       ├── AutopilotPanel.tsx       # Panel AI Autopilot, selector backend, & kartu diagnostik FAIL
│       ├── BlochSphereSvg.tsx       # Visualisasi Bola Bloch tereduksi per qubit
│       ├── QasmAndCodePanel.tsx     # Editor OpenQASM 2.0, kode TS, & kode Qiskit
│       ├── CloudExecutionPanel.tsx  # Runner REST API & inspektor request/response JSON
│       ├── ClassicalComparisonLab.tsx # Padanan logika TS vs gerbang kuantum & uji reversibilitas
│       └── PitchDeckSection.tsx     # Viewer slide presentasi & unduh Markdown
├── python_bridge/
│   ├── main.py                      # Microservice FastAPI + Qiskit Aer / IBM Runtime (CORS ketat)
│   ├── requirements.txt             # Dependensi Python
│   └── README.md                    # Panduan setup microservice Python
└── docs/
    ├── PITCH_DECK.md                # Dokumentasi & pitch deck teknis untuk kompetisi/portofolio
    └── screenshots/                 # Tangkapan layar UI KuantumLab v2.0 untuk halaman utama GitHub
        ├── kuantumlab-circuit-visualizer.png
        ├── kuantumlab-autopilot-openqasm.png
        ├── kuantumlab-rest-api-deck.png
        ├── kuantumlab-pitch-deck.png
        └── kuantumlab-qiskit-bridge.png
```

---

## Autopilot Test Runner & Ringkasan Verifikasi

Panel **03. Autopilot Test Runner & Diagnostik AI** menjalankan alur otomatis `reset → pasang gerbang → U† → verifikasi statevector & fase → audit OpenQASM 2.0 → eksekusi REST API` (mendukung engine **Node.js Ideal**, **QPU Simulasi**, maupun **Qiskit Bridge**):

| Suite / ID Tes | Skenario Uji | Invers `U†` | Target Terverifikasi | Status |
| :--- | :--- | :---: | :--- | :---: |
| `TEST_A` | `H → S → T` pada `q[0]` | Ya | Kembali ke `\|00⟩` (`100%`), fase `0°`, ada `tdg`/`sdg` | PASS |
| `TEST_BONUS` | `X` pada `q[0]` (uji little-endian `\|q[1]q[0]⟩`) | Tidak | `\|01⟩` (`100%`) pada UI & REST API | PASS |
| `TEST_B_RX` / `TEST_B_RZ` | Rotasi `RX(π/2)` & `H → RZ(π/2)` pada `q[0]` | Ya | Kembali ke `\|00⟩` (`100%`), `rx(-pi/2)` / `rz(-pi/2)` | PASS |
| `TEST_C` | Sirkuit 2-qubit tak simetris (`H, T, CX, S, RX`) | Ya | Kembali ke `\|00⟩` (`100%`), fase `0°` | PASS |
| `TEST-CNOT-1..3` | Verifikasi arah kontrol/target `CX` (`q0→q1`, `q1→q0`, `00`) | Tidak | `\|11⟩`, `\|01⟩`, dan `\|00⟩` (`100%`) | PASS |
| `INTERFERENCE_HZH` | Interferensi `H → Z → H` pada `q[0]` | Tidak | `\|01⟩` (`100%`), fase `0°` | PASS |
| `GROVER_SEARCH` & `U†` | Grover 2-Qubit (`\|11⟩`) & pembalikan `U†` | Opsional | `\|11⟩` (`100%`) / kembali `\|00⟩` (`100%`) | PASS |

- **Preset bawaan:** *Tes A, Bonus, B & C (U† Lengkap)*, *Bell State, Interferensi & Grover*, dan *Simulasi FAIL (Uji AI Diagnostik)* untuk menguji deteksi kesalahan serta saran perbaikan AI secara langsung.

---

## Batasan Simulator

- **Simulasi klasik di CPU:** Seluruh perhitungan di frontend maupun backend `quantum-circuit` adalah simulator statevector di CPU klasik, bukan perangkat keras kuantum fisik (kecuali bila dihubungkan ke QPU IBM Quantum lewat `python_bridge`).
- **Kapasitas qubit UI:** Editor sirkuit visual dan Autopilot mendukung **1–4 qubit** agar visualisasi statevector ($2^n$ basis) tetap responsif di browser; backend `node-ideal-sim` menerima hingga 8 qubit.
- **Mode QPU Simulasi:** Profil *Simulated Superconducting QPU* memodelkan derau depolarizing & readout secara matematis pada simulator lokal untuk tujuan edukasi.
- **Python Qiskit Bridge (`127.0.0.1:8000`):** Hanya berjalan saat microservice `python_bridge` dijalankan lokal (atau di-host secara terpisah via HTTPS). Di deployment cloud/Vercel, endpoint backend mengembalikan pesan informatif bila URL bridge mengarah ke `localhost`/`127.0.0.1`.

---

## Cara Menjalankan Secara Lokal

### Prasyarat
- **Node.js v22+** (atau v24+)
- **Python 3.10+** (opsional, hanya jika ingin mengaktifkan **Microservice Bridge Eksternal Qiskit**)

> **Catatan untuk pengguna Windows:** Pastikan nama folder proyek **tidak** mengandung karakter `&` maupun *em-dash* `—` (gunakan nama bersih seperti `D:\kuantumlab-simulator`) agar wrapper `.cmd` dan skrip PowerShell berjalan lancar.

### 1. Menjalankan Aplikasi Web & Backend Node.js

```bash
npm install
npm run dev
```

Buka browser dan akses `http://localhost:3000`.

Untuk build produksi:

```bash
npm run build
npm run start
```

### 2. Mengaktifkan Microservice Python (FastAPI + Qiskit) *(Opsional)*

Lihat detail lengkap di [`python_bridge/README.md`](python_bridge/README.md):

```powershell
cd python_bridge
python -m venv venv

# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# macOS / Linux:
# source venv/bin/activate

pip install -r requirements.txt
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Lalu di tab **05. Eksekusi Cloud / Backend via REST API**, pilih **Microservice Bridge Eksternal (FastAPI + Qiskit)** dan klik **Cek Status** → **Kirim & Eksekusi OpenQASM**.

---

## Arsitektur Hybrid & Perbandingan Eksekusi

```text
[ Browser React + TypeScript ]
   │  • Visual Circuit Grid + Reduced Bloch Sphere + Statevector
   │  • Sinkronisasi OpenQASM 2.0 Dua Arah
   ▼  POST /api/quantum/execute
[ Express Server (server.ts · Port 3000) ]
   ├── Node.js Ideal Simulator (quantum-circuit)        ~27 ms / 1024 shots
   ├── Simulated Superconducting QPU (1.5% Noise)       ~28 ms / 1024 shots
   └── HTTP Bridge ──▶ [ FastAPI + Qiskit Aer (Port 8000) ] ~270 ms / 1024 shots
                           └── Opsional: IBM Quantum Runtime SamplerV2
```

---

## Ringkasan Endpoint REST API

| Method | Path | Deskripsi |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Status & versi (`2.0.0`) server Express dan engine `quantum-circuit` |
| `POST` | `/api/quantum/execute` | Menjalankan payload `{ qasm, shots, backendProfile, bridgeUrl?, useIbmRuntime? }` |
| `POST` | `/api/quantum/bridge-health` | Mengecek konektivitas `/health` dari microservice Python FastAPI |
| `POST` | `/api/ai/parse-test-suite` | Mengubah skenario bahasa natural menjadi `TestSuitePayload` JSON via Gemini |
| `POST` | `/api/ai/analyze-failure` | Menganalisis laporan tes `FAIL` (statevector, fase, `U†`, OpenQASM) via Gemini |

---

## Deployment & Push ke GitHub

1. **Update & Push ke GitHub** (`.gitignore` sudah mengecualikan `node_modules/`, `dist/`, `.env*`, dan folder `venv/`):

```powershell
git add .
git commit -m "feat(v2.0): add Gemini AI Autopilot Test Runner & Diagnostics"
git push origin main
```

2. **Deploy Produksi**:
   - **Vercel (Frontend + Serverless API `/api/*`)**: Hubungkan repositori ke Vercel, set Environment Variable **`GEMINI_API_KEY`** di Project Settings Vercel agar fitur AI Autopilot aktif (`api/index.ts` & `vercel.json` sudah tersedia, dilengkapi rate-limiter per IP). Catatan: pilih salah satu lockfile saja (`package-lock.json` atau `bun.lock`) sebelum push jika ingin build lebih konsisten.
   - **Aplikasi Web + Express Backend (Node.js)**: Build dengan `npm run build` lalu jalankan `npm run start` (`node server.ts` di port `3000` atau `process.env.PORT`) di Render, Railway, atau Cloud Run.
   - **Microservice Python Bridge**: Jalankan lokal dengan `python -m uvicorn main:app --host 127.0.0.1 --port 8000` (CORS default `http://localhost:3000`), atau deploy `python_bridge/` ke server HTTPS terpisah dan set `QUANTUM_BRIDGE_URL` pada environment backend.

