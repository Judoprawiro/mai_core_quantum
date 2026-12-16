# Python Microservice Bridge (FastAPI + Qiskit)

Microservice ini mengaktifkan target eksekusi ke-3 di **KuantumLab** (**Microservice Bridge Eksternal**) sehingga string **OpenQASM 2.0** yang dirancang di frontend TypeScript dapat dieksekusi oleh **Qiskit AerSimulator** atau dikirim langsung ke perangkat keras fisik **IBM Quantum (Open Plan)** via `SamplerV2`.

## 1. Instalasi & Menjalankan Server Lokal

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

## 2. Verifikasi Endpoint

Cek kesehatan server:

```bash
curl http://127.0.0.1:8000/health
```

Uji kirim sirkuit Bell State OpenQASM 2.0:

```bash
curl -X POST http://127.0.0.1:8000/execute \
  -H "Content-Type: application/json" \
  -d '{"qasm":"OPENQASM 2.0;\ninclude \"qelib1.inc\";\nqreg q[2];\ncreg c[2];\nh q[0];\ncx q[0], q[1];\nmeasure q[0] -> c[0];\nmeasure q[1] -> c[1];","shots":1024}'
```

## 3. Menghubungkan ke KuantumLab

1. Buka bagian **04. Eksekusi Cloud / Backend via REST API** di KuantumLab.
2. Pilih target **Microservice Bridge Eksternal (FastAPI + Qiskit)**.
3. Pastikan URL endpoint terisi `http://127.0.0.1:8000/execute` (atau URL server Anda).
4. Klik **Cek Status** lalu **Kirim & Eksekusi OpenQASM**.

## 4. Menjalankan di QPU Fisik IBM Quantum (Open Plan)

1. Masuk ke [IBM Quantum Platform](https://quantum.ibm.com/), pilih region `us-east`, buat instance **Open Plan**, lalu salin **API Key (44 karakter)** dan **Instance CRN**.
2. Salin `python_bridge/.env.example` menjadi `python_bridge/.env` dan isi kredensial Anda:

```env
IBM_QUANTUM_TOKEN=tempel_api_key_44_karakter_kamu_di_sini
IBM_QUANTUM_INSTANCE=tempel_crn_instance_kamu_di_sini
```

3. Restart server `uvicorn`, lalu centang opsi **IBM Quantum Hardware (QPU Fisik)** di panel **04. Eksekusi Cloud / Backend** KuantumLab (menggunakan `generate_preset_pass_manager` + `SamplerV2(mode=backend)` dan mendukung pengecekan antrean lewat `GET /job/{job_id}`).
