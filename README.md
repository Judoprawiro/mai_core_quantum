# KuantumLab — Simulator Sirkuit Kuantum, OpenQASM 2.0 & Qiskit Bridge

Laboratorium interaktif berbasis **React + TypeScript** dan **Express** (mendukung antarmuka dwibahasa **Indonesia & English**) untuk merancang sirkuit kuantum, mengamati evolusi statevector serta Bola Bloch langkah demi langkah, mengekspor sirkuit ke standar industri **OpenQASM 2.0**, dan mengeksekusinya melalui **REST API** (simulator Node.js `quantum-circuit`, simulasi QPU berderau, atau microservice Python **FastAPI + Qiskit**).

## 📸 Tampilan Antarmuka (Bilingual: Indonesia & English)

| Perancang Sirkuit, Statevector & Bola Bloch | Eksekusi REST API, Logika TS & Pitch Deck |
| :---: | :---: |
| ![KuantumLab Circuit & Statevector Visualizer](docs/screenshots/kuantumlab-circuit-visualizer.png) | ![KuantumLab REST API & Pitch Deck](docs/screenshots/kuantumlab-rest-api-deck.png) |
| *Sirkuit interaktif, evolusi amplitudo, Bola Bloch tereduksi, dan ekspor OpenQASM 2.0* | *Eksekusi backend Node.js/Qiskit, perbandingan reversibilitas TS, dan Pitch Deck teknis* |

---

## Fitur Utama

1. **Perancang Sirkuit Kuantum Interaktif (1–4 Qubit)**
   - Palet gerbang lengkap: `H`, `X`, `Y`, `Z`, `S`, `T`, `RX(θ)`, `RY(θ)`, `RZ(θ)`, `CX` (CNOT), `CZ`, `SWAP`, `CCX` (Toffoli 3-qubit), dan `Measure`.
   - Tombol **Uji Reversibel (`U†`)** untuk menambahkan invers uniter secara otomatis (`S → S†`, `T → T†`, `R(θ) → R(-θ)`) sekaligus melebarkan kolom kanvas secara otomatis (tanpa batas 32 kolom tombol manual `+ Kolom`), membuktikan komputasi kuantum selalu dapat dikembalikan ke `|0…0⟩`.
2. **Visualisasi Statevector & Bola Bloch per Langkah**
   - Timeline scrubbing (`Awal` → `Langkah 1..N`) untuk melihat perubahan dari basis tunggal ke superposisi lalu entanglement.
   - Histogram probabilitas basis `|ket⟩`, tabel amplitudo kompleks (`α = a + bi`) beserta indikator fase, serta Bola Bloch tereduksi per qubit (`purity Tr(ρ²)` dan `entanglement entropy`).
3. **Sinkronisasi OpenQASM 2.0 & Kode Sumber Dua Arah**
   - Menghasilkan kode **OpenQASM 2.0**, skrip **TypeScript** (`import QuantumCircuit from 'quantum-circuit'`), dan kode **Python FastAPI + Qiskit** secara langsung.
   - Sunting kode OpenQASM 2.0 secara manual lalu terapkan kembali ke sirkuit visual atau unduh sebagai file `.qasm`.
4. **Eksekusi REST API 3-Tier (`POST /api/quantum/execute`)**
   - **Node.js Ideal Simulator**: Eksekusi eksak + multishot sampling menggunakan `quantum-circuit`.
   - **Simulasi QPU Superkonduktor**: Menambahkan 1.5% depolarizing noise dan 1.5% readout error seperti perangkat keras fisik.
   - **Microservice Bridge Eksternal (FastAPI + Qiskit)**: Meneruskan OpenQASM ke `python_bridge/main.py` untuk dijalankan di `AerSimulator` lokal atau **IBM Quantum Runtime**.
5. **Laboratorium Perbandingan Logika Klasik (TypeScript) & Deck Teknis**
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
├── server.ts                        # Server Express + Vite middleware + REST API kuantum
├── src/
│   ├── App.tsx                      # Tata letak utama & orkestrasi alur simulasi
│   ├── lib/
│   │   ├── i18n.tsx                 # Konteks bahasa & kamus dwibahasa (Indonesia / English)
│   │   └── quantumEngine.ts         # Engine statevector TS, Bloch vector, & OpenQASM parser/exporter
│   └── components/
│       ├── CircuitEditor.tsx        # Grid sirkuit interaktif, palet gerbang, & preset
│       ├── StateVisualizations.tsx  # Histogram probabilitas, statevector, & timeline langkah
│       ├── BlochSphereSvg.tsx       # Visualisasi Bola Bloch tereduksi per qubit
│       ├── QasmAndCodePanel.tsx     # Editor OpenQASM 2.0, kode TS, & kode Qiskit
│       ├── CloudExecutionPanel.tsx  # Runner REST API & inspektor request/response JSON
│       ├── ClassicalComparisonLab.tsx # Padanan logika TS vs gerbang kuantum & uji reversibilitas
│       └── PitchDeckSection.tsx     # Viewer slide presentasi & unduh Markdown
├── python_bridge/
│   ├── main.py                      # Microservice FastAPI + Qiskit Aer / IBM Runtime
│   ├── requirements.txt             # Dependensi Python
│   └── README.md                    # Panduan setup microservice Python
└── docs/
    ├── PITCH_DECK.md                # Dokumentasi & pitch deck teknis untuk kompetisi/portofolio
    └── screenshots/                 # Tangkapan layar UI untuk halaman utama GitHub
        ├── kuantumlab-circuit-visualizer.png
        └── kuantumlab-rest-api-deck.png
```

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
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload --reload-exclude "venv/*"
```

Lalu di tab **04. Eksekusi Cloud / Backend via REST API**, pilih **Microservice Bridge Eksternal (FastAPI + Qiskit)** dan klik **Cek Status** → **Kirim & Eksekusi OpenQASM**.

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
| `GET` | `/api/health` | Status server Express & engine `quantum-circuit` |
| `POST` | `/api/quantum/execute` | Menjalankan payload `{ qasm, shots, backendProfile, bridgeUrl?, useIbmRuntime? }` |
| `POST` | `/api/quantum/bridge-health` | Mengecek konektivitas `/health` dari microservice Python FastAPI |

---

## Deployment & Push ke GitHub

1. **Inisialisasi Git & Push** (`.gitignore` sudah mengecualikan `node_modules/`, `dist/`, `.env*`, dan folder `venv/`):

```powershell
git init
git add .
git commit -m "feat: initial release KuantumLab (TS Circuit Simulator, OpenQASM 2.0 & Qiskit Bridge)"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<REPO>.git
git push -u origin main
```

2. **Deploy Produksi**:
   - **Aplikasi Web + Express Backend**: Build dengan `npm run build` lalu jalankan `npm run start` (`node server.ts` di port `3000` atau `process.env.PORT`) di Render, Railway, atau Cloud Run.
   - **Microservice Python Bridge**: Deploy folder `python_bridge/` sebagai layanan terpisah (`uvicorn main:app --host 0.0.0.0 --port $PORT`), lalu arahkan `QUANTUM_BRIDGE_URL` pada environment backend Express ke URL service Python tersebut.

