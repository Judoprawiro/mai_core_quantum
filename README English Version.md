[Bahasa Indonesia](README.md) · **English**

# KuantumLab — Quantum Circuit Simulator, OpenQASM 2.0 & Qiskit Bridge

An interactive quantum computing workbench built with **React + TypeScript** and **Express** (featuring a **bilingual Indonesia & English** interface) to design quantum circuits, inspect statevector and Bloch sphere evolution step by step, export circuits to the industry-standard **OpenQASM 2.0** format, and execute them via **REST API** (Node.js `quantum-circuit` simulator, noisy superconducting QPU simulation, or an external Python **FastAPI + Qiskit** microservice).

## 📸 Interface Preview (Bilingual: Indonesia & English)

| Circuit Designer, Statevector & Bloch Sphere | REST API Execution, TS Logic & Pitch Deck |
| :---: | :---: |
| ![KuantumLab Circuit & Statevector Visualizer](docs/screenshots/kuantumlab-circuit-visualizer.png) | ![KuantumLab REST API & Pitch Deck](docs/screenshots/kuantumlab-rest-api-deck.png) |
| *Interactive circuit grid, amplitude evolution, reduced Bloch sphere, and OpenQASM 2.0 export* | *Node.js/Qiskit backend execution, TS reversibility comparison, and technical Pitch Deck* |

---

## Key Features

1. **Interactive Quantum Circuit Designer (1–4 Qubits)**
   - Complete gate palette: `H`, `X`, `Y`, `Z`, `S`, `T`, `RX(θ)`, `RY(θ)`, `RZ(θ)`, `CX` (CNOT), `CZ`, `SWAP`, `CCX` (3-qubit Toffoli), and `Measure`.
   - **Reversibility Test (`U†`)** button to automatically append the unitary inverse and verify that quantum computation can always be reversed back to `|0…0⟩`.
2. **Step-by-Step Statevector & Bloch Sphere Visualizations**
   - Timeline scrubbing (`Initial` → `Step 1..N`) to observe transitions from a single basis state into superposition and entanglement.
   - Basis probability histogram `|ket⟩`, complex amplitude table (`α = a + bi`) with phase indicators, and reduced Bloch spheres per qubit (`purity Tr(ρ²)` and `entanglement entropy`).
3. **Bidirectional OpenQASM 2.0 & Source Code Synchronization**
   - Live code generation for **OpenQASM 2.0**, **TypeScript** (`import QuantumCircuit from 'quantum-circuit'`), and **Python FastAPI + Qiskit**.
   - Edit OpenQASM 2.0 code manually and apply it back onto the visual circuit grid, or download it as a `.qasm` file.
4. **3-Tier REST API Execution (`POST /api/quantum/execute`)**
   - **Node.js Ideal Simulator**: Exact statevector execution + multishot sampling powered by `quantum-circuit`.
   - **Simulated Superconducting QPU**: Injects 1.5% depolarizing noise and 1.5% readout error to mimic real physical hardware.
   - **External Microservice Bridge (FastAPI + Qiskit)**: Proxies OpenQASM payloads to `python_bridge/main.py` for execution on local `AerSimulator` or **IBM Quantum Runtime**.
5. **Classical Logic (TypeScript) Comparison Lab & Technical Deck**
   - Compares `!bit`, `Math.random() < 0.5`, `if (c) target = !target`, and `a && b` (irreversible) against reversible quantum gates.
   - Includes an interactive 6-slide **Technical Deck** downloadable as `.md` or viewable at `docs/PITCH_DECK.md`.

---

## Built-in Experiments

- **Bell State (`|Φ+⟩`)** — `H(q0)` + `CNOT(q0, q1)` producing ~50% `|00⟩` and ~50% `|11⟩`.
- **Single Superposition (`H`)** — `H(q0)` without entanglement.
- **GHZ State (3 Qubits)** — Full 3-qubit entanglement (`50% |000⟩`, `50% |111⟩`).
- **Quantum Interference (`H-Z-H`)** & **Double Hadamard (`H → H`)** — Demonstrating constructive and destructive wave interference.
- **Reversible Toffoli AND (`CCX`)** — 3-qubit gate that preserves input states without erasing information.
- **Grover's Search (`|11⟩`)** — Oracle (`CZ`) + Diffuser locates the `|11⟩` target state with `100%` probability in a single iteration.
- **Quantum Teleportation (3 Qubits)** — Transfers a secret state `ry(pi/3)` (`25% |1⟩`) from `q[0]` to `q[2]` via a Bell pair `q[1]-q[2]`.

---

## Project Structure

```text
├── server.ts                          # Express server + Vite middleware + Quantum REST API
├── src/
│   ├── App.tsx                        # Main layout & simulation workflow orchestration
│   ├── lib/
│   │   ├── i18n.tsx                   # Bilingual context & dictionary (Indonesia / English)
│   │   └── quantumEngine.ts           # TS statevector engine, Bloch vectors & OpenQASM parser/exporter
│   └── components/
│       ├── CircuitEditor.tsx          # Interactive circuit grid, gate palette & presets
│       ├── StateVisualizations.tsx    # Probability histogram, statevector table & step timeline
│       ├── BlochSphereSvg.tsx         # Reduced Bloch sphere visualization per qubit
│       ├── QasmAndCodePanel.tsx       # OpenQASM 2.0, TypeScript & Qiskit code viewer/editor
│       ├── CloudExecutionPanel.tsx    # REST API runner & JSON request/response inspector
│       ├── ClassicalComparisonLab.tsx # TS logic equivalents vs quantum gates & reversibility lab
│       └── PitchDeckSection.tsx       # Interactive presentation slide viewer & Markdown export
├── python_bridge/
│   ├── main.py                        # FastAPI + Qiskit Aer / IBM Quantum Runtime microservice
│   ├── requirements.txt               # Python dependencies
│   └── README.md                      # Python microservice setup guide
└── docs/
    ├── PITCH_DECK.md                  # Technical documentation & pitch deck for competitions/portfolios
    └── screenshots/                   # UI screenshots for the GitHub repository homepage
        ├── kuantumlab-circuit-visualizer.png
        └── kuantumlab-rest-api-deck.png
```

---

## Running Locally

### Prerequisites
- **Node.js v22+** (or v24+)
- **Python 3.10+** (optional, only required if enabling the **External Qiskit Microservice Bridge**)

> **Note for Windows users:** Ensure the project folder path does **not** contain an ampersand (`&`) character (e.g., use `D:\kuantumlab`) so `.cmd` wrappers inside `node_modules\.bin` run smoothly in PowerShell/CMD.

### 1. Start the Web App & Node.js Backend

```bash
npm install
npm run dev
```

Open your browser and navigate to `http://localhost:3000`.

For a production build:

```bash
npm run build
npm run start
```

### 2. Start the Python Microservice (FastAPI + Qiskit) *(Optional)*

See [`python_bridge/README.md`](python_bridge/README.md) for full details:

```powershell
cd python_bridge
python -m venv venv

# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# macOS / Linux:
# source venv/bin/activate

pip install -r requirements.txt
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Then in tab **04. Cloud / Backend Execution via REST API**, select **External Microservice Bridge (FastAPI + Qiskit)** and click **Check Status** → **Send & Execute OpenQASM**.

---

## Hybrid Architecture & Execution Benchmark

```text
[ React + TypeScript Browser Client ]
   │  • Visual Circuit Grid + Reduced Bloch Sphere + Statevector
   │  • Bidirectional OpenQASM 2.0 Synchronization
   ▼  POST /api/quantum/execute
[ Express Server (server.ts · Port 3000) ]
   ├── Node.js Ideal Simulator (quantum-circuit)              ~27 ms / 1024 shots
   ├── Simulated Superconducting QPU (1.5% Noise)             ~28 ms / 1024 shots
   └── HTTP Bridge ──▶ [ FastAPI + Qiskit Aer (Port 8000) ]  ~270 ms / 1024 shots
                           └── Optional: IBM Quantum Runtime SamplerV2
```

---

## REST API Endpoints Summary

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Express server & `quantum-circuit` engine health status |
| `POST` | `/api/quantum/execute` | Executes `{ qasm, shots, backendProfile, bridgeUrl?, useIbmRuntime? }` |
| `POST` | `/api/quantum/bridge-health` | Checks `/health` connectivity of the external Python FastAPI microservice |

---

## Deployment & Pushing to GitHub

1. **Git Initialization & Push** (`.gitignore` already excludes `node_modules/`, `dist/`, `.env*`, and `venv/`):

```powershell
git init
git add .
git commit -m "feat: initial release KuantumLab (TS Circuit Simulator, OpenQASM 2.0 & Qiskit Bridge)"
git branch -M main
git remote add origin https://github.com<USERNAME>/<REPO>.git
git push -u origin main
```

2. **Production Deployment**:
   - **Web App + Express Backend**: Build with `npm run build` and start via `npm run start` (`node server.ts` on port `3000` or `process.env.PORT`) on Render, Railway, or Google Cloud Run.
   - **Python Microservice Bridge**: Deploy the `python_bridge/` directory as a separate service (`uvicorn main:app --host 0.0.0.0 --port $PORT`), then set `QUANTUM_BRIDGE_URL` in the Express backend environment to point to the deployed Python service URL.
