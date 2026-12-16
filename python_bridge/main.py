import os
import time
from typing import Dict, Optional

try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:
    pass

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from qiskit import QuantumCircuit, transpile

try:
    from qiskit_aer import AerSimulator

    HAS_AER = True
except ImportError:
    from qiskit.providers.basic_provider import BasicSimulator

    HAS_AER = False

MAX_QUBITS = 20
LOCAL_SIMULATOR = AerSimulator() if HAS_AER else BasicSimulator()

ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    ).split(",")
    if origin.strip()
]

app = FastAPI(
    title="KuantumLab — Qiskit OpenQASM Bridge",
    description="Microservice Python FastAPI yang mengeksekusi sirkuit OpenQASM 2.0 menggunakan Qiskit Aer / BasicSimulator atau IBM Quantum Runtime (SamplerV2).",
    version="1.3.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


class ExecuteRequest(BaseModel):
    qasm: str = Field(..., min_length=1, description="String sirkuit OpenQASM 2.0")
    shots: int = Field(default=1024, ge=1, le=10000, description="Jumlah shots pengukuran")
    use_ibm_runtime: bool = Field(
        default=False,
        description="Jika True dan IBM_QUANTUM_TOKEN valid diset, kirim ke QPU fisik IBM Quantum Open Plan via SamplerV2",
    )
    wait_for_result: bool = Field(
        default=False,
        description="False (default aman) langsung mengembalikan jobId; True menunggu antrean QPU hingga selesai",
    )
    ibm_backend_name: Optional[str] = Field(
        default=None,
        description="Nama backend IBM Quantum opsional (contoh: ibm_brisbane)",
    )


def is_real_env_value(val: Optional[str]) -> bool:
    if not val or not val.strip():
        return False
    lowered = val.strip().lower()
    placeholders = ("tempel_", "your_token", "your_instance", "placeholder", "changeme", "example")
    return not any(p in lowered for p in placeholders)


def get_ibm_service():
    token = os.getenv("IBM_QUANTUM_TOKEN")
    instance = os.getenv("IBM_QUANTUM_INSTANCE")
    if not is_real_env_value(token):
        raise HTTPException(
            status_code=400,
            detail="IBM_QUANTUM_TOKEN belum diatur dengan kunci valid di environment atau python_bridge/.env.",
        )
    try:
        from qiskit_ibm_runtime import QiskitRuntimeService
    except ImportError as err:
        raise HTTPException(
            status_code=500,
            detail="Package qiskit-ibm-runtime belum terinstal. Jalankan: pip install -r requirements.txt",
        ) from err

    return QiskitRuntimeService(
        channel="ibm_quantum_platform",
        token=token,
        instance=instance if is_real_env_value(instance) else None,
    )


def extract_pub_counts(pub_result) -> Dict[str, int]:
    try:
        creg_name = next(iter(pub_result.data.keys()))
        raw_counts = getattr(pub_result.data, creg_name).get_counts()
    except Exception:
        raw_counts = pub_result.join_data().get_counts()
    return {str(k).replace(" ", ""): int(v) for k, v in raw_counts.items()}


@app.get("/health")
def health_check():
    ibm_configured = is_real_env_value(os.getenv("IBM_QUANTUM_TOKEN"))
    ibm_instance = is_real_env_value(os.getenv("IBM_QUANTUM_INSTANCE"))
    return {
        "ok": True,
        "service": "kuantumlab-qiskit-bridge",
        "simulator": "AerSimulator" if HAS_AER else "BasicSimulator",
        "ibmRuntimeConfigured": ibm_configured,
        "ibmQuantumConfigured": ibm_configured,
        "ibmInstanceConfigured": ibm_instance,
    }


@app.post("/execute")
def execute_qasm(req: ExecuteRequest) -> Dict[str, object]:
    start = time.perf_counter()

    try:
        try:
            from qiskit import qasm2

            qc = qasm2.loads(req.qasm)
        except Exception:
            qc = QuantumCircuit.from_qasm_str(req.qasm)
    except Exception as err:
        raise HTTPException(
            status_code=400,
            detail=f"Sintaks OpenQASM 2.0 tidak valid: {err}",
        ) from err

    if qc.num_qubits < 1 or qc.num_qubits > MAX_QUBITS:
        raise HTTPException(
            status_code=400,
            detail=f"Jumlah qubit ({qc.num_qubits}) di luar batas aman bridge (1–{MAX_QUBITS} qubit).",
        )

    if qc.num_clbits == 0 or qc.count_ops().get("measure", 0) == 0:
        qc.measure_all()

    # Jalur 1: Hardware Fisik IBM Quantum (Open Plan via SamplerV2)
    if req.use_ibm_runtime:
        try:
            from qiskit.transpiler import generate_preset_pass_manager
            from qiskit_ibm_runtime import SamplerV2 as Sampler

            service = get_ibm_service()
            backend = (
                service.backend(req.ibm_backend_name)
                if req.ibm_backend_name
                else service.least_busy(
                    operational=True,
                    simulator=False,
                    min_num_qubits=qc.num_qubits,
                )
            )

            # Wajib transpilasi ke ISA (Instruction Set Architecture) hardware IBM
            pm = generate_preset_pass_manager(backend=backend, optimization_level=1)
            isa_circuit = pm.run(qc)

            # Open Plan wajib menggunakan mode=backend (bukan Session)
            sampler = Sampler(mode=backend)
            job = sampler.run([(isa_circuit,)], shots=req.shots)

            if not req.wait_for_result:
                return {
                    "status": "QUEUED",
                    "jobId": job.job_id(),
                    "backend": f"ibm-qpu:{backend.name}",
                    "numQubits": qc.num_qubits,
                    "shots": req.shots,
                    "executionTimeMs": round((time.perf_counter() - start) * 1000, 2),
                    "counts": {},
                    "message": "Job masuk antrean QPU IBM. Cek hasil via GET /job/{jobId}.",
                }

            pub_result = job.result()[0]
            counts = extract_pub_counts(pub_result)
            elapsed_ms = round((time.perf_counter() - start) * 1000, 2)
            return {
                "status": "COMPLETED",
                "jobId": job.job_id(),
                "backend": f"ibm-qpu:{backend.name}",
                "numQubits": qc.num_qubits,
                "shots": req.shots,
                "executionTimeMs": elapsed_ms,
                "counts": counts,
            }
        except HTTPException:
            raise
        except Exception as err:
            raise HTTPException(
                status_code=502,
                detail=f"Eksekusi IBM Quantum Runtime gagal: {err}",
            ) from err

    # Jalur 2: Eksekusi Lokal Cepat (AerSimulator / BasicSimulator)
    try:
        compiled = transpile(qc, LOCAL_SIMULATOR)
        result = LOCAL_SIMULATOR.run(compiled, shots=req.shots).result()
        raw_counts = result.get_counts()
        counts = {str(k).replace(" ", ""): int(v) for k, v in raw_counts.items()}
        elapsed_ms = round((time.perf_counter() - start) * 1000, 2)

        return {
            "status": "COMPLETED",
            "backend": "qiskit-aer-simulator" if HAS_AER else "qiskit-basic-simulator",
            "numQubits": qc.num_qubits,
            "shots": req.shots,
            "executionTimeMs": elapsed_ms,
            "counts": counts,
        }
    except Exception as err:
        raise HTTPException(
            status_code=500,
            detail=f"Simulasi Qiskit gagal: {err}",
        ) from err


@app.get("/job/{job_id}")
def get_ibm_job_result(job_id: str) -> Dict[str, object]:
    """Endpoint untuk mengecek status antrean & hasil job IBM Quantum secara asinkron."""
    start = time.perf_counter()
    try:
        service = get_ibm_service()
        job = service.job(job_id)
        status = str(job.status())

        if status != "DONE":
            return {
                "jobId": job_id,
                "status": "QUEUED" if status in ("QUEUED", "INITIALIZING", "VALIDATING", "RUNNING") else status,
                "ibmStatus": status,
                "backend": f"ibm-qpu:{job.backend().name}",
                "executionTimeMs": round((time.perf_counter() - start) * 1000, 2),
                "counts": {},
            }

        pub_result = job.result()[0]
        counts = extract_pub_counts(pub_result)
        return {
            "jobId": job_id,
            "status": "COMPLETED",
            "ibmStatus": status,
            "backend": f"ibm-qpu:{job.backend().name}",
            "executionTimeMs": round((time.perf_counter() - start) * 1000, 2),
            "counts": counts,
        }
    except HTTPException:
        raise
    except Exception as err:
        raise HTTPException(
            status_code=502,
            detail=f"Gagal mengambil status job IBM Quantum ({job_id}): {err}",
        ) from err
