# KuantumLab v2.0 — Quantum Circuit Simulator, AI Autopilot, OpenQASM 2.0 & Qiskit Bridge

> 📖 **[Baca dalam Bahasa Indonesia](README.md)** · Part of the **`mai_core_quantum`** (MAI Core Quantum) repository: **KuantumLab v2.0** interactive quantum computing laboratory interface.

An interactive **React + TypeScript** and **Express** quantum computing laboratory (with a **bilingual English & Indonesian UI**) for designing quantum circuits, inspecting step-by-step statevector evolution and Bloch spheres, running automated tests with **Gemini AI Autopilot & Failure Diagnostics**, exporting circuits to industry-standard **OpenQASM 2.0**, and executing them via **REST API** (`quantum-circuit` Node.js simulator, simulated noisy superconducting QPU, or a **FastAPI + Qiskit** Python microservice).

## 📸 Interface Preview (Bilingual: English & Indonesian)

| Circuit Designer, Statevector & Bloch Sphere | AI Autopilot Test Runner & OpenQASM 2.0 |
| :---: | :---: |
| ![KuantumLab Circuit & Statevector Visualizer](docs/screenshots/kuantumlab-circuit-visualizer.png) | ![KuantumLab Autopilot & OpenQASM 2.0](docs/screenshots/kuantumlab-autopilot-openqasm.png) |
| *Interactive circuit grid (01), statevector & reduced Bloch spheres (02)* | *Autopilot Test Runner + engine selector (03) & OpenQASM 2.0 export (04)* |

| 3-Tier REST API & TypeScript Logic Comparison | Technical Pitch Deck & Qiskit FastAPI Bridge |
| :---: | :---: |
| ![KuantumLab REST API & TypeScript Logic](docs/screenshots/kuantumlab-rest-api-deck.png) | ![KuantumLab Pitch Deck](docs/screenshots/kuantumlab-pitch-deck.png) |
| *3-tier REST API execution (05) & classical TypeScript comparison (06)* | *6-slide interactive technical Pitch Deck (07) with `.md` export* |

<details>
<summary>📷 View live <strong>FastAPI + Qiskit Aer Bridge</strong> execution (<code>POST /execute</code> 200 OK)</summary>

![KuantumLab Qiskit OpenQASM Bridge](docs/screenshots/kuantumlab-qiskit-bridge.png)

</details>

---

## Key Features

1. **Interactive Quantum Circuit Designer (1–4 Qubits)**
   - Complete gate palette: `H`, `X`, `Y`, `Z`, `S`, `T`, `RX(θ)`, `RY(θ)`, `RZ(θ)`, `CX` (CNOT), `CZ`, `SWAP`, `CCX` (3-qubit Toffoli), and `Measure`.
   - **Test Reversible (`U†`)** action that automatically appends the exact unitary inverse (`S → S†`, `T → T†`, `R(θ) → R(-θ)`) while dynamically expanding canvas columns (no manual `+ Column` limit), verifying that every tested gate sequence cleanly returns to `|0…0⟩`.
2. **Step-by-Step Statevector & Bloch Sphere Visualization**
   - Timeline scrubbing (`Init` → `Step 1..N`) to inspect evolution from a single basis state into superposition and entanglement.
   - Basis state probability histogram (`|ket⟩`), complex amplitude table (`α = a + bi`) with phase indicators, and per-qubit reduced Bloch spheres (`purity Tr(ρ²)` and `entanglement entropy`).
3. **Autopilot Test Runner & AI Diagnostics (`v2.0`)**
   - **Natural Language Input (Gemini AI)**: Describe verification scenarios in plain English or Indonesian, and AI automatically converts them into an executable JSON test suite (`POST /api/ai/parse-test-suite`).
   - **Structured Suite Runner & Automation**: Executes `reset → apply gates → U† → verify statevector & phase → inspect OpenQASM 2.0 → execute REST API` across built-in presets or custom JSON suites (supporting **Node.js Ideal**, **Simulated QPU**, and **Qiskit Bridge**).
   - **Automated Failure Diagnostics**: Any `FAIL` case is automatically routed to the Gemini diagnostic endpoint (`POST /api/ai/analyze-failure`) to audit `U†` reversal order, adjoint angles, residual phase, and suggest fixes.
4. **Two-Way OpenQASM 2.0 & Source Code Synchronization**
   - Generates live **OpenQASM 2.0**, **TypeScript** (`import QuantumCircuit from 'quantum-circuit'`), and **Python FastAPI + Qiskit** source code.
   - Edit OpenQASM 2.0 directly and apply changes back to the visual circuit, or download as a `.qasm` file.
5. **3-Tier REST API Execution (`POST /api/quantum/execute`)**
   - **Node.js Ideal Simulator**: Exact execution + multishot sampling via `quantum-circuit`.
   - **Simulated Superconducting QPU**: Applies 1.5% depolarizing noise and 1.5% readout error to mimic physical hardware behavior.
   - **External Python Microservice Bridge (FastAPI + Qiskit)**: Forwards OpenQASM to `python_bridge/main.py` for local `AerSimulator` execution or **IBM Quantum Runtime**.
6. **Classical Logic Comparison Lab (TypeScript) & Technical Deck**
   - Contrasts irreversible classical TypeScript operations (`!bit`, `Math.random() < 0.5`, `if (c) target = !target`, `a && b`) with reversible quantum gates.
   - Includes an interactive 6-slide **Technical Pitch Deck** downloadable as `.md` or readable in `docs/PITCH_DECK.md`.

---

## Built-in Experiments

- **Bell State (`|Φ+⟩`)** — `H(q0)` + `CNOT(q0, q1)` producing ~50% `|00⟩` and ~50% `|11⟩`.
- **Single-Qubit Superposition (`H`)** — `H(q0)` without entanglement.
- **GHZ State (3 Qubits)** — Full 3-qubit entanglement (`50% |000⟩`, `50% |111⟩`).
- **Quantum Interference (`H-Z-H`)** & **Double Hadamard (`H → H`)** — Demonstrating constructive and destructive interference.
- **Reversible Toffoli AND (`CCX`)** — 3-qubit reversible gate preserving input information.
- **Grover's Search (`|11⟩`)** — Oracle (`CZ`) + Diffuser locating `|11⟩` with `100%` probability in 1 iteration.
- **Quantum Teleportation (3 Qubits)** — Transfers the prepared `ry(pi/3)` state (`25% |1⟩`) from `q[0]` to `q[2]` via a `q[1]-q[2]` Bell pair.

---

## Project Structure

```text
├── api/
│   └── index.ts                     # Vercel Serverless Function entrypoint for all /api/* routes
├── server.ts                        # Express server + Vite middleware + quantum REST API & AI rate limiter
├── vercel.json                      # Vercel routing config (/api/* & SPA fallback)
├── LICENSE                          # MIT License
├── src/
│   ├── App.tsx                      # Main layout & simulation workflow orchestration
│   ├── lib/
│   │   ├── i18n.tsx                 # Language context & bilingual dictionary (English / Indonesian)
│   │   ├── autopilotRunner.ts       # JSON Autopilot engine, circuit adapter, & AI diagnostic client
│   │   └── quantumEngine.ts         # TS statevector engine, Bloch vector math, & OpenQASM parser/exporter
│   └── components/
│       ├── CircuitEditor.tsx        # Interactive circuit grid, gate palette, & presets
│       ├── StateVisualizations.tsx  # Probability histogram, statevector table, & step timeline
│       ├── AutopilotPanel.tsx       # AI Autopilot UI, backend selector, & FAIL diagnostic card
│       ├── BlochSphereSvg.tsx       # Reduced per-qubit Bloch sphere visualization
│       ├── QasmAndCodePanel.tsx     # OpenQASM 2.0 editor, TypeScript code, & Qiskit snippet
│       ├── CloudExecutionPanel.tsx  # REST API runner & JSON request/response inspector
│       ├── ClassicalComparisonLab.tsx # TS classical logic vs quantum gates & reversibility lab
│       └── PitchDeckSection.tsx     # Presentation slide viewer & Markdown export
├── python_bridge/
│   ├── main.py                      # FastAPI + Qiskit Aer / IBM Runtime microservice (strict CORS)
│   ├── requirements.txt             # Python dependencies
│   └── README.md                    # Python microservice setup guide
└── docs/
    ├── PITCH_DECK.md                # Technical documentation & pitch deck
    └── screenshots/                 # Clean UI screenshots for repository README
        ├── kuantumlab-circuit-visualizer.png
        ├── kuantumlab-autopilot-openqasm.png
        ├── kuantumlab-rest-api-deck.png
        ├── kuantumlab-pitch-deck.png
        └── kuantumlab-qiskit-bridge.png
```

---

## Autopilot Test Runner & Verification Summary

Section **03. Autopilot Test Runner & AI Diagnostics** runs an automated cycle (`reset → apply gates → U† → verify statevector & phase → inspect OpenQASM 2.0 → execute REST API`) across **Node.js Ideal**, **Simulated QPU**, and **Qiskit Bridge** backends:

| Suite / Test ID | Scenario | `U†` Inverse | Verified Expectation | Status |
| :--- | :--- | :---: | :--- | :---: |
| `TEST_A` | `H → S → T` on `q[0]` | Yes | Returns to `\|00⟩` (`100%`), phase `0°`, includes `tdg`/`sdg` | PASS |
| `TEST_BONUS` | `X` on `q[0]` (little-endian `\|q[1]q[0]⟩` check) | No | `\|01⟩` (`100%`) across UI & REST API | PASS |
| `TEST_B_RX` / `TEST_B_RZ` | `RX(π/2)` & `H → RZ(π/2)` on `q[0]` | Yes | Returns to `\|00⟩` (`100%`), `rx(-pi/2)` / `rz(-pi/2)` | PASS |
| `TEST_C` | Asymmetric 2-qubit circuit (`H, T, CX, S, RX`) | Yes | Returns to `\|00⟩` (`100%`), phase `0°` | PASS |
| `TEST-CNOT-1..3` | `CX` control/target direction (`q0→q1`, `q1→q0`, `00`) | No | `\|11⟩`, `\|01⟩`, and `\|00⟩` (`100%`) | PASS |
| `INTERFERENCE_HZH` | `H → Z → H` interference on `q[0]` | No | `\|01⟩` (`100%`), phase `0°` | PASS |
| `GROVER_SEARCH` & `U†` | 2-qubit Grover (`\|11⟩`) & `U†` reversal | Optional | `\|11⟩` (`100%`) / returns to `\|00⟩` (`100%`) | PASS |

- **Built-in Presets:** *Tests A, Bonus, B & C (Full U†)*, *Bell State, Interference & Grover*, and *Simulated FAIL (Test AI Diagnostics)* to verify failure detection and automated AI fix recommendations.

---

## Simulator Limitations & Scope

- **Classical CPU simulation:** All calculations in the browser and `quantum-circuit` backend run as classical statevector simulations on CPU, not physical quantum hardware (unless explicitly routed to IBM Quantum hardware via `python_bridge`).
- **UI qubit capacity:** The visual circuit editor and Autopilot support **1–4 qubits** to keep $2^n$ statevector visualizations responsive in the browser; the Node.js `node-ideal-sim` backend accepts up to 8 qubits.
- **Simulated QPU mode:** The *Simulated Superconducting QPU* profile mathematically applies depolarizing and readout noise on top of ideal simulation for educational comparison.
- **Python Qiskit Bridge (`127.0.0.1:8000`):** Available when `python_bridge` runs locally (or is hosted separately over HTTPS). On cloud/Vercel deployments, the backend returns a clear message if the bridge URL targets `localhost` or `127.0.0.1`.

---

## Running Locally

### Prerequisites
- **Node.js v22+** (or v24+)
- **Python 3.10+** (optional, required only for the **External Qiskit Python Bridge**)

> **Windows Note:** Avoid `&` or em-dash `—` characters in the project folder path (e.g., use `D:\kuantumlab-simulator`) so `.cmd` wrappers and PowerShell scripts execute cleanly.

### 1. Start the Web App & Node.js Backend

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

For production builds:

```bash
npm run build
npm run start
```

### 2. Enable the Python Microservice (FastAPI + Qiskit) *(Optional)*

See [`python_bridge/README.md`](python_bridge/README.md) for full details:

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

Then in section **05. Cloud / Backend Execution via REST API**, select **External Microservice Bridge (FastAPI + Qiskit)** and click **Check Status** → **Send & Execute OpenQASM**.

---

## Hybrid Architecture & Execution Comparison

```text
[ Browser React + TypeScript ]
   │  • Visual Circuit Grid + Reduced Bloch Sphere + Statevector
   │  • Two-Way OpenQASM 2.0 Synchronization
   ▼  POST /api/quantum/execute
[ Express Server (server.ts · Port 3000) ]
   ├── Node.js Ideal Simulator (quantum-circuit)        ~27 ms / 1024 shots
   ├── Simulated Superconducting QPU (1.5% Noise)       ~28 ms / 1024 shots
   └── HTTP Bridge ──▶ [ FastAPI + Qiskit Aer (Port 8000) ] ~270 ms / 1024 shots
                           └── Optional: IBM Quantum Runtime SamplerV2
```

---

## REST API Endpoints

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Status & version (`2.0.0`) of the Express server and `quantum-circuit` engine |
| `POST` | `/api/quantum/execute` | Executes `{ qasm, shots, backendProfile, bridgeUrl?, useIbmRuntime? }` |
| `POST` | `/api/quantum/bridge-health` | Checks `/health` connectivity of the FastAPI Python microservice |
| `POST` | `/api/ai/parse-test-suite` | Converts natural-language scenarios into a `TestSuitePayload` JSON via Gemini |
| `POST` | `/api/ai/analyze-failure` | Analyzes `FAIL` test reports (statevector, phase, `U†`, OpenQASM) via Gemini |

---

## GitHub Push & Production Deployment

1. **Commit & Push to GitHub** (`.gitignore` already excludes `node_modules/`, `dist/`, `.env*`, and `venv/`):

```powershell
git add .
git commit -m "feat(v2.0): add Gemini AI Autopilot Test Runner & Diagnostics"
git push origin main
```

2. **Production Deployment**:
   - **Vercel (Frontend + Serverless `/api/*`)**: Connect the repository to Vercel and add **`GEMINI_API_KEY`** under Project Settings → Environment Variables (`api/index.ts` and `vercel.json` handle serverless routing, with per-IP rate limiting enabled). Note: keep a single lockfile (`package-lock.json` or `bun.lock`) for deterministic installs.
   - **Full-Stack Node.js (Express)**: Run `npm run build` followed by `npm run start` (`node server.ts` on port `3000` or `process.env.PORT`) on Render, Railway, or Cloud Run.
   - **Python Qiskit Bridge**: Run locally via `python -m uvicorn main:app --host 127.0.0.1 --port 8000` (default CORS: `http://localhost:3000`), or host `python_bridge/` separately over HTTPS and configure `QUANTUM_BRIDGE_URL` in the backend environment.
