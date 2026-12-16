import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import dotenv from 'dotenv';
import QuantumCircuit from 'quantum-circuit';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

type BackendProfile =
  | 'node-ideal-sim'
  | 'simulated-superconducting-qpu'
  | 'external-qiskit-bridge';

interface ExecuteBody {
  qasm?: unknown;
  shots?: unknown;
  backendProfile?: unknown;
  bridgeUrl?: unknown;
  useIbmRuntime?: unknown;
  waitForResult?: unknown;
}

function sampleNoisyCounts(
  exactProbs: number[],
  numQubits: number,
  shots: number,
  depolarizingRate = 0.015,
  readoutErrorRate = 0.015
): Record<string, number> {
  const dim = 1 << numQubits;
  const uniform = 1 / dim;
  const mixedProbs = exactProbs.map(
    (p) => (1 - depolarizingRate) * p + depolarizingRate * uniform
  );

  // Build cumulative distribution
  const cdf: number[] = [];
  let acc = 0;
  for (let i = 0; i < dim; i++) {
    acc += mixedProbs[i] ?? 0;
    cdf.push(acc);
  }
  if (cdf.length > 0) cdf[cdf.length - 1] = 1;

  const counts: Record<string, number> = {};
  for (let s = 0; s < shots; s++) {
    const r = Math.random();
    let idx = 0;
    while (idx < dim - 1 && r > cdf[idx]) {
      idx++;
    }

    // Apply independent per-qubit readout bit-flip noise
    let measuredIdx = idx;
    for (let q = 0; q < numQubits; q++) {
      if (Math.random() < readoutErrorRate) {
        measuredIdx ^= 1 << q;
      }
    }

    const bitstring = measuredIdx.toString(2).padStart(numQubits, '0');
    counts[bitstring] = (counts[bitstring] ?? 0) + 1;
  }

  return counts;
}

function isAllowedBridgeUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      engine: 'quantum-circuit',
      openQasmVersion: '2.0',
    });
  });

  app.post('/api/quantum/bridge-health', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { bridgeUrl?: unknown };
    const raw =
      typeof body.bridgeUrl === 'string' && body.bridgeUrl.trim().length > 0
        ? body.bridgeUrl.trim()
        : process.env.QUANTUM_BRIDGE_URL ?? '';

    if (!raw || !isAllowedBridgeUrl(raw)) {
      res.status(400).json({ ok: false, error: 'URL bridge tidak valid (harus http:// atau https://).' });
      return;
    }

    try {
      const parsed = new URL(raw);
      const healthUrl = `${parsed.origin}/health`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const upstream = await fetch(healthUrl, { signal: controller.signal });
      clearTimeout(timeout);
      const data = (await upstream.json().catch(() => null)) as Record<string, unknown> | null;
      if (!upstream.ok || !data) {
        res.status(502).json({
          ok: false,
          error: `Bridge merespons HTTP ${upstream.status}.`,
        });
        return;
      }
      res.json({
        ok: true,
        healthUrl,
        service: data.service ?? 'python-qiskit-bridge',
        simulator: data.simulator ?? 'AerSimulator',
        ibmRuntimeConfigured: Boolean(data.ibmRuntimeConfigured ?? data.ibmQuantumConfigured),
        ibmInstanceConfigured: Boolean(data.ibmInstanceConfigured),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Server Python belum berjalan.';
      res.status(502).json({
        ok: false,
        error: `Tidak dapat menjangkau bridge (${message}). Jalankan uvicorn main:app --port 8000.`,
      });
    }
  });

  app.post('/api/quantum/bridge-job', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { bridgeUrl?: unknown; jobId?: unknown; shots?: unknown };
    const raw =
      typeof body.bridgeUrl === 'string' && body.bridgeUrl.trim().length > 0
        ? body.bridgeUrl.trim()
        : process.env.QUANTUM_BRIDGE_URL ?? '';
    const jobId = typeof body.jobId === 'string' ? body.jobId.trim() : '';
    const shots = typeof body.shots === 'number' && Number.isFinite(body.shots) ? body.shots : 1024;

    if (!raw || !isAllowedBridgeUrl(raw) || !jobId) {
      res.status(400).json({
        status: 'ERROR',
        error: 'bridgeUrl dan jobId wajib diisi.',
      });
      return;
    }

    try {
      const parsed = new URL(raw);
      const jobUrl = `${parsed.origin}/job/${encodeURIComponent(jobId)}`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const upstream = await fetch(jobUrl, { signal: controller.signal });
      clearTimeout(timeout);

      const data = (await upstream.json().catch(() => null)) as Record<string, unknown> | null;
      if (!upstream.ok || !data) {
        res.status(502).json({
          jobId,
          status: 'ERROR',
          backendProfile: 'external-qiskit-bridge',
          backendLabel: 'IBM Quantum Physical QPU',
          error: `Bridge merespons HTTP ${upstream.status}${data?.detail ? `: ${String(data.detail)}` : ''}.`,
        });
        return;
      }

      const counts = (data.counts ?? {}) as Record<string, number>;
      const total = Object.values(counts).reduce((sum, v) => sum + Number(v || 0), 0) || shots;
      const probabilities: Record<string, number> = {};
      for (const [ket, count] of Object.entries(counts)) {
        probabilities[ket] = Number((Number(count) / total).toFixed(4));
      }

      const upstreamBackend =
        typeof data.backend === 'string' && data.backend.trim().length > 0
          ? data.backend.trim()
          : 'IBM QPU';

      res.json({
        jobId,
        status: data.status === 'COMPLETED' ? 'COMPLETED' : 'QUEUED',
        backendProfile: 'external-qiskit-bridge',
        backendLabel: `IBM Quantum Physical QPU (${upstreamBackend})`,
        bridgeTarget: jobUrl,
        executionTimeMs: Number(data.executionTimeMs ?? 0),
        numQubits: Object.keys(counts)[0]?.length ?? 2,
        shots,
        qasmSent: '',
        counts,
        probabilities,
        marginalQubitProbOne: [],
        statevector: [],
        noiseApplied: true,
        message: typeof data.ibmStatus === 'string' ? `IBM Status: ${data.ibmStatus}` : undefined,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal memeriksa status job IBM Quantum.';
      res.status(502).json({
        jobId,
        status: 'ERROR',
        backendProfile: 'external-qiskit-bridge',
        backendLabel: 'IBM Quantum Physical QPU',
        error: message,
      });
    }
  });

  app.post('/api/quantum/execute', async (req: Request, res: Response) => {
    const startMs = performance.now();
    const body = (req.body ?? {}) as ExecuteBody;

    if (typeof body.qasm !== 'string' || body.qasm.trim().length === 0) {
      res.status(400).json({
        status: 'ERROR',
        error: 'Payload "qasm" wajib berupa string OpenQASM 2.0 yang valid.',
      });
      return;
    }

    const qasm = body.qasm.trim();
    const rawShots = typeof body.shots === 'number' ? body.shots : Number(body.shots ?? 1024);
    const shots = Number.isFinite(rawShots) ? Math.min(10000, Math.max(1, Math.round(rawShots))) : 1024;
    const profile: BackendProfile =
      body.backendProfile === 'simulated-superconducting-qpu' ||
      body.backendProfile === 'external-qiskit-bridge'
        ? body.backendProfile
        : 'node-ideal-sim';

    const jobId = `qjob_${crypto.randomBytes(5).toString('hex')}`;

    if (profile === 'external-qiskit-bridge') {
      const targetUrl =
        typeof body.bridgeUrl === 'string' && body.bridgeUrl.trim().length > 0
          ? body.bridgeUrl.trim()
          : process.env.QUANTUM_BRIDGE_URL ?? '';

      if (!targetUrl || !isAllowedBridgeUrl(targetUrl)) {
        res.status(400).json({
          jobId,
          status: 'ERROR',
          backendProfile: profile,
          backendLabel: 'External Qiskit / Cirq Python Bridge',
          executionTimeMs: Number((performance.now() - startMs).toFixed(2)),
          shots,
          qasmSent: qasm,
          error:
            'URL microservice Python Qiskit/Cirq belum diisi atau tidak valid (gunakan http:// atau https://).',
        });
        return;
      }

      try {
        const useIbmRuntime = Boolean(body.useIbmRuntime);
        const waitForResult = body.waitForResult === false ? false : true;
        const controller = new AbortController();
        const timeoutMs = useIbmRuntime ? (waitForResult ? 120000 : 25000) : 15000;
        const timeout = setTimeout(() => controller.abort(), timeoutMs);
        const upstream = await fetch(targetUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            qasm,
            shots,
            use_ibm_runtime: useIbmRuntime,
            wait_for_result: waitForResult,
          }),
          signal: controller.signal,
        });
        clearTimeout(timeout);

        const data = (await upstream.json().catch(() => null)) as Record<string, unknown> | null;
        if (!upstream.ok || !data) {
          res.status(502).json({
            jobId,
            status: 'ERROR',
            backendProfile: profile,
            backendLabel: useIbmRuntime
              ? 'IBM Quantum Physical QPU'
              : 'External Qiskit AerSimulator Bridge',
            bridgeTarget: targetUrl,
            executionTimeMs: Number((performance.now() - startMs).toFixed(2)),
            shots,
            qasmSent: qasm,
            error: `Microservice mengembalikan HTTP ${upstream.status}${data?.detail ? `: ${String(data.detail)}` : ''}.`,
          });
          return;
        }

        const counts = (data.counts ?? {}) as Record<string, number>;
        const total = Object.values(counts).reduce((sum, v) => sum + Number(v || 0), 0) || shots;
        const probabilities: Record<string, number> = {};
        for (const [ket, count] of Object.entries(counts)) {
          probabilities[ket] = Number((Number(count) / total).toFixed(4));
        }

        const upstreamBackend =
          typeof data.backend === 'string' && data.backend.trim().length > 0
            ? data.backend.trim()
            : 'Qiskit Bridge';
        const resolvedJobId =
          typeof data.jobId === 'string' && data.jobId.trim().length > 0
            ? data.jobId.trim()
            : jobId;
        const resolvedStatus = data.status === 'QUEUED' ? 'QUEUED' : 'COMPLETED';
        const inferredQubits =
          typeof data.numQubits === 'number'
            ? data.numQubits
            : Object.keys(counts)[0]?.length ?? 2;

        res.json({
          jobId: resolvedJobId,
          status: resolvedStatus,
          backendProfile: profile,
          backendLabel: useIbmRuntime
            ? `IBM Quantum Physical QPU (${upstreamBackend})`
            : `External Qiskit Bridge (${upstreamBackend})`,
          bridgeTarget: targetUrl,
          executionTimeMs: Number((performance.now() - startMs).toFixed(2)),
          numQubits: inferredQubits,
          shots,
          qasmSent: qasm,
          counts,
          probabilities,
          marginalQubitProbOne: [],
          statevector: [],
          noiseApplied: useIbmRuntime,
          message: typeof data.message === 'string' ? data.message : undefined,
        });
        return;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Gagal menghubungi bridge microservice.';
        res.status(502).json({
          jobId,
          status: 'ERROR',
          backendProfile: profile,
          backendLabel: 'External Qiskit / Cirq Python Bridge',
          bridgeTarget: targetUrl,
          executionTimeMs: Number((performance.now() - startMs).toFixed(2)),
          shots,
          qasmSent: qasm,
          error: `Koneksi ke microservice gagal: ${message}`,
        });
        return;
      }
    }

    // Local Node.js execution using `quantum-circuit`
    try {
      const circuit = new QuantumCircuit();
      let importErrors: Array<{ msg?: string; line?: number }> = [];
      circuit.importQASM(qasm, (errors) => {
        if (Array.isArray(errors)) {
          importErrors = errors;
        }
      });

      if (importErrors.length > 0) {
        res.status(400).json({
          jobId,
          status: 'ERROR',
          backendProfile: profile,
          backendLabel: 'Node.js quantum-circuit Engine',
          executionTimeMs: Number((performance.now() - startMs).toFixed(2)),
          shots,
          qasmSent: qasm,
          error: importErrors.map((e) => e.msg || 'Kesalahan sintaks OpenQASM').join('; '),
        });
        return;
      }

      if (circuit.numQubits < 1 || circuit.numQubits > 8) {
        res.status(400).json({
          jobId,
          status: 'ERROR',
          backendProfile: profile,
          backendLabel: 'Node.js quantum-circuit Engine',
          executionTimeMs: Number((performance.now() - startMs).toFixed(2)),
          shots,
          qasmSent: qasm,
          error: `Jumlah qubit (${circuit.numQubits}) harus antara 1 dan 8.`,
        });
        return;
      }

      circuit.run();
      const rawState = circuit.stateAsSimpleArray();
      const exactProbs = rawState.map((c) => c.re * c.re + c.im * c.im);
      const marginalProbOne = circuit.probabilities();

      const statevector = rawState.map((c, idx) => {
        const ket = idx.toString(2).padStart(circuit.numQubits, '0');
        const re = Math.abs(c.re) < 1e-10 ? 0 : Number(c.re.toFixed(6));
        const im = Math.abs(c.im) < 1e-10 ? 0 : Number(c.im.toFixed(6));
        return {
          ket,
          re,
          im,
          probability: Number((re * re + im * im).toFixed(6)),
        };
      });

      const noiseApplied = profile === 'simulated-superconducting-qpu';
      const counts = noiseApplied
        ? sampleNoisyCounts(exactProbs, circuit.numQubits, shots)
        : circuit.measureAllMultishot(shots);

      const probabilities: Record<string, number> = {};
      const dim = 1 << circuit.numQubits;
      for (let i = 0; i < dim; i++) {
        const ket = i.toString(2).padStart(circuit.numQubits, '0');
        const c = counts[ket] ?? 0;
        if (c > 0 || exactProbs[i] > 1e-6) {
          probabilities[ket] = Number((c / shots).toFixed(4));
        }
      }

      res.json({
        jobId,
        status: 'COMPLETED',
        backendProfile: profile,
        backendLabel: noiseApplied
          ? 'Simulated Superconducting QPU (Depolarizing + Readout Noise)'
          : 'Node.js quantum-circuit Ideal Simulator',
        executionTimeMs: Number((performance.now() - startMs).toFixed(2)),
        numQubits: circuit.numQubits,
        shots,
        qasmSent: qasm,
        counts,
        probabilities,
        marginalQubitProbOne: marginalProbOne.map((p) => Number(p.toFixed(4))),
        statevector,
        noiseApplied,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Eksekusi sirkuit kuantum gagal.';
      res.status(500).json({
        jobId,
        status: 'ERROR',
        backendProfile: profile,
        backendLabel: 'Node.js quantum-circuit Engine',
        executionTimeMs: Number((performance.now() - startMs).toFixed(2)),
        shots,
        qasmSent: qasm,
        error: message,
      });
    }
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.get('*', async (req: Request, res: Response, next) => {
      try {
        const templatePath = path.resolve(__dirname, 'index.html');
        const fs = await import('node:fs');
        const rawHtml = fs.readFileSync(templatePath, 'utf-8');
        const html = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KuantumLab server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
