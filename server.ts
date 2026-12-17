import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import crypto from 'node:crypto';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import QuantumCircuit from 'quantum-circuit';
import { createServer as createViteServer } from 'vite';

dotenv.config({ override: true });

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

function isHostedCloudRuntime(): boolean {
  return Boolean(process.env.VERCEL || process.env.K_SERVICE || process.env.RENDER);
}

function isLoopbackBridgeUrl(raw: string): boolean {
  try {
    const hostname = new URL(raw).hostname.toLowerCase();
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
  } catch {
    return false;
  }
}

const aiRateLimitWindowMs = 15 * 60 * 1000;
const aiRateLimitMaxRequests = 20;
const aiRateLimitBuckets = new Map<string, number[]>();

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function enforceAiRateLimit(req: Request, res: Response, lang: 'id' | 'en'): boolean {
  const ip = getClientIp(req);
  const now = Date.now();
  const recent = (aiRateLimitBuckets.get(ip) ?? []).filter(
    (ts) => now - ts < aiRateLimitWindowMs
  );

  if (recent.length >= aiRateLimitMaxRequests) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((aiRateLimitWindowMs - (now - recent[0])) / 1000)
    );
    res.setHeader('Retry-After', String(retryAfterSec));
    res.status(429).json({
      error:
        lang === 'en'
          ? `Too many AI requests from your IP. Please wait ${retryAfterSec}s or use Preset Suites / JSON Editor.`
          : `Batas permintaan AI per IP tercapai sementara. Coba lagi dalam ${retryAfterSec} detik atau gunakan Preset Suite / Editor JSON.`,
    });
    return false;
  }

  recent.push(now);
  aiRateLimitBuckets.set(ip, recent);
  if (aiRateLimitBuckets.size > 500) {
    for (const [key, timestamps] of aiRateLimitBuckets.entries()) {
      if (timestamps.every((ts) => now - ts >= aiRateLimitWindowMs)) {
        aiRateLimitBuckets.delete(key);
      }
    }
  }
  return true;
}

function getGeminiClient(): GoogleGenAI | null {
  const rawKey = process.env.GEMINI_API_KEY ?? process.env.Gemini_API_KEY;
  const apiKey = rawKey?.trim().replace(/^["']|["']$/g, '');
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 35000,
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

function extractCleanJson(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed || '{}';
}

function isRetryableOverloadError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  const status =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : undefined;

  if (/requests per day|daily limit|quota exceeded/i.test(message)) {
    return false;
  }

  return (
    status === 503 ||
    status === 429 ||
    /\b503\b/.test(message) ||
    /high demand|overloaded|unavailable|temporarily|timeout/i.test(message)
  );
}

function isOverloadOrQuotaError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  const status =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : undefined;
  return (
    status === 503 ||
    status === 429 ||
    /\b(503|429)\b/.test(message) ||
    /high demand|overloaded|unavailable|rate limit|quota/i.test(message)
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timeout (${ms / 1000}s)`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function createAiInteractionWithFallback(
  ai: GoogleGenAI,
  params: {
    systemInstruction: string;
    input: string;
    schema: Record<string, unknown>;
  }
) {
  const customModel = process.env.GEMINI_MODEL?.trim();
  const candidates = customModel
    ? [customModel]
    : ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'];

  const maxRetriesPerModel = 1;
  let lastError: unknown;

  for (const model of candidates) {
    for (let attempt = 0; attempt <= maxRetriesPerModel; attempt++) {
      try {
        const interaction = await withTimeout(
          ai.interactions.create({
            model,
            system_instruction: params.systemInstruction,
            input: params.input,
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: params.schema,
            },
          }),
          35000,
          `Gemini (${model})`
        );
        if (interaction.output_text?.trim()) {
          return { model, text: extractCleanJson(interaction.output_text) };
        }
        throw new Error(`Model ${model} mengembalikan respons kosong (status: ${interaction.status}).`);
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(`[KuantumLab AI] ${model} attempt ${attempt + 1} failed: ${msg}`);

        const canRetry = isRetryableOverloadError(err) && attempt < maxRetriesPerModel;
        if (!canRetry) {
          break;
        }
        const backoffMs = 600 * Math.pow(2, attempt) + Math.floor(Math.random() * 250);
        await sleep(backoffMs);
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

function buildDiagnosticSystemPrompt(lang: 'id' | 'en'): string {
  if (lang === 'en') {
    return `You are the Quantum Circuit Diagnostic AI for **KuantumLab**.
Your job is to analyze **FAIL** autopilot test reports accurately, concisely, and actionably.

### KuantumLab System Rules
1. **Qubit Ordering (Little-Endian):** Basis states are written as \`|q[n-1]...q[0]⟩\`, where \`q[0]\` is the rightmost bit (LSB) and \`q[1]\` is to its left. Example: \`X\` on \`q[0]\` from \`|00⟩\` gives \`|01⟩\`, not \`|10⟩\`.
2. **Unitary Inverse (\`U†\` / \`Test Reversible\`):** For $U = G_n \\cdots G_2 G_1$ starting from \`|0...0⟩\`, the exact inverse is $U^\\dagger = G_1^\\dagger G_2^\\dagger \\cdots G_n^\\dagger$ (reverse chronological gate order, preserving target/control qubits, replacing each gate with its adjoint).
3. **Adjoints & Rotation Angles:**
   - Hermitian gates (\`H\`, \`X\`, \`Y\`, \`Z\`, \`CX\`, \`CZ\`, \`SWAP\`, \`CCX\`) are self-adjoint.
   - \`S\` becomes \`S†\` (\`sdg\` in OpenQASM 2.0), \`T\` becomes \`T†\` (\`tdg\` in OpenQASM 2.0), and vice versa.
   - Rotations \`RX(θ)\`, \`RY(θ)\`, \`RZ(θ)\` become \`RX(-θ)\`, \`RY(-θ)\`, \`RZ(-θ)\`.
4. **Expected Reversibility Target:** Running $U$ followed by $U^\\dagger$ from \`|0...0⟩\` must return to \`|0...0⟩\` (probability >= 0.999) with phase \`0°\`.

### Mandatory Analysis Priority
1. Pinpoint what missed (\`finalState\`, probability, phaseDeg, OpenQASM 2.0 snippets, or backend \`counts\`).
2. Audit \`U†\` gate order, qubit target/control wiring, and adjoint angles.
3. Audit phase residuals or remaining entanglement from the statevector.
4. Provide concrete, actionable fixes without inventing nonexistent file paths.
Respond in clear technical English.`;
  }

  return `Kamu adalah AI Diagnostik Sirkuit Kuantum untuk aplikasi **KuantumLab**.
Tugasmu adalah menganalisis laporan pengujian autopilot yang berstatus **FAIL** secara akurat, ringkas, dan dapat langsung ditindaklanjuti.

### Aturan Dasar Sistem KuantumLab
1. **Konvensi Urutan Qubit (Little-Endian):** State basis ditulis sebagai \`|q[n-1]...q[0]⟩\`, di mana \`q[0]\` berada di bit paling kanan (LSB). Contoh: \`X\` pada \`q[0]\` dari \`|00⟩\` menghasilkan \`|01⟩\`, bukan \`|10⟩\`.
2. **Balikan Uniter (\`U†\` / \`Test Reversible\`):** Untuk sirkuit $U = G_n \\cdots G_2 G_1$ dari \`|0...0⟩\`, balikan yang benar adalah $U^\\dagger = G_1^\\dagger G_2^\\dagger \\cdots G_n^\\dagger$ (urutan langkah dibalik dari belakang ke depan, target/kontrol qubit dipertahankan, setiap gerbang diganti *adjoint*-nya).
3. **Adjoint & Sudut Rotasi:**
   - Gerbang Hermitian (\`H\`, \`X\`, \`Y\`, \`Z\`, \`CX\`, \`CZ\`, \`SWAP\`, \`CCX\`) adalah adjoint dirinya sendiri.
   - \`S\` menjadi \`S†\` (\`sdg\` di OpenQASM 2.0), \`T\` menjadi \`T†\` (\`tdg\` di OpenQASM 2.0), dan sebaliknya.
   - Rotasi \`RX(θ)\`, \`RY(θ)\`, \`RZ(θ)\` menjadi \`RX(-θ)\`, \`RY(-θ)\`, \`RZ(-θ)\`.
4. **Target Sukses Balikan dari \`|0...0⟩\`:** Jika tes menjalankan $U$ lalu $U^\\dagger$ dari \`|0...0⟩\`, hasil akhirnya harus kembali ke \`|0...0⟩\` (\`100%\`) dengan fase \`0°\`.

### Langkah Analisis Wajib
1. Sebutkan secara langsung apa yang meleset (\`finalState\`, probabilitas, fase derajat, potongan OpenQASM 2.0, atau \`counts\` backend).
2. Audit urutan gerbang \`U†\`, target/kontrol qubit (\`q[0]\` vs \`q[1]\`), dan tanda sudut rotasi / adjoint (\`tdg\`, \`sdg\`, \`rx(-theta)\`).
3. Audit sisa fase atau *entanglement* dari statevector serta sinkronisasi OpenQASM 2.0 ke backend.
4. Berikan langkah perbaikan konkret tanpa mengarang nama file/fungsi yang tidak ada di payload.
Tulis jawaban dalam Bahasa Indonesia yang jelas dan teknis.`;
}

export function createApiApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      version: '2.0.0',
      engine: 'quantum-circuit',
      openQasmVersion: '2.0',
      aiConfigured: Boolean(getGeminiClient()),
      hostedRuntime: isHostedCloudRuntime(),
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

    if (isHostedCloudRuntime() && isLoopbackBridgeUrl(raw)) {
      res.status(400).json({
        ok: false,
        error:
          'Bridge Python lokal (127.0.0.1 / localhost) hanya tersedia saat dijalankan di komputer lokal. Di Vercel/cloud, gunakan Node.js Ideal Simulator atau Simulasi QPU, atau deploy python_bridge ke URL HTTPS publik.',
      });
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

      if (isHostedCloudRuntime() && isLoopbackBridgeUrl(targetUrl)) {
        res.status(400).json({
          jobId,
          status: 'ERROR',
          backendProfile: profile,
          backendLabel: 'External Qiskit / Cirq Python Bridge',
          bridgeTarget: targetUrl,
          executionTimeMs: Number((performance.now() - startMs).toFixed(2)),
          shots,
          qasmSent: qasm,
          error:
            'Bridge Python lokal (127.0.0.1:8000) hanya tersedia saat aplikasi dijalankan di komputer lokal. Untuk cloud/Vercel, gunakan Node.js Ideal Simulator / Simulasi QPU atau arahkan URL bridge ke server HTTPS publik.',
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

  app.post('/api/ai/parse-test-suite', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      prompt?: unknown;
      lang?: unknown;
      defaultBackendEnabled?: unknown;
      shots?: unknown;
    };

    const userPrompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const lang: 'id' | 'en' = body.lang === 'en' ? 'en' : 'id';
    const defaultBackendEnabled =
      typeof body.defaultBackendEnabled === 'boolean' ? body.defaultBackendEnabled : true;
    const rawShots = typeof body.shots === 'number' ? body.shots : 1024;
    const shots = Number.isFinite(rawShots) ? Math.min(4096, Math.max(100, Math.round(rawShots))) : 1024;

    if (!userPrompt) {
      res.status(400).json({
        error:
          lang === 'en'
            ? 'Please enter a natural language test scenario description.'
            : 'Mohon masukkan deskripsi skenario tes dalam bahasa natural.',
      });
      return;
    }

    if (!enforceAiRateLimit(req, res, lang)) {
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          lang === 'en'
            ? 'GEMINI_API_KEY is not configured in server Secrets yet. Add it in Settings > Secrets, or run the built-in JSON / Preset suites directly.'
            : 'GEMINI_API_KEY belum dikonfigurasi di Secrets server. Tambahkan melalui Settings > Secrets, atau jalankan preset / editor JSON bawaan secara langsung.',
      });
      return;
    }

    try {
      const systemInstruction = `You convert natural-language quantum circuit verification descriptions into a valid KuantumLab Autopilot JSON TestSuitePayload.
Rules:
- Qubit count \`qubits\` must be an integer between 1 and 4.
- Bitstrings in \`expected.finalState\` and \`expected.backendTopState\` must be pure binary strings (ONLY "0" and "1", NO "|", "⟩", or ">" brackets) in little-endian \`q[qubits-1]...q[0]\` order (length equal to \`qubits\`, e.g. "00", "01", "10", "11"). Note: X on q[0] with 2 qubits produces "01".
- Supported gate names (uppercase): "H", "X", "Y", "Z", "S", "SDG", "T", "TDG", "RX", "RY", "RZ", "CX", "CZ", "SWAP", "CCX".
- Single-qubit gates: \`targets\` has 1 qubit index (0..qubits-1). For RX/RY/RZ set \`angle\` string like "pi/2", "-pi/2", "pi/4".
- CX/CZ: 1 control in \`controls\`, 1 distinct target in \`targets\`. SWAP: 2 distinct indices in \`targets\`. CCX: 2 distinct \`controls\`, 1 distinct target (qubits >= 3).
- \`step\` is 1-indexed sequential integer (1, 2, 3...).
- Set \`runInverse: true\` whenever the user asks to reverse, invert, or test U†.
- \`expected.minProbability\` is a number in 0..1 (e.g. 0.999 deterministic, 0.45 superposition).
- Only include \`qasmIncludes\` snippets using valid OpenQASM 2.0 lowercase syntax (e.g. "h q[0];", "tdg q[0];").
- Language for \`suiteName\` and test \`name\`: ${lang === 'en' ? 'English' : 'Indonesian'}.`;

      const aiResult = await createAiInteractionWithFallback(ai, {
        systemInstruction,
        input: `User test specification:\n${userPrompt}`,
        schema: {
          type: 'object',
          properties: {
            suiteName: { type: 'string' },
            qubits: { type: 'integer' },
            tests: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  name: { type: 'string' },
                  runInverse: { type: 'boolean' },
                  gates: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        gate: { type: 'string' },
                        targets: { type: 'array', items: { type: 'integer' } },
                        controls: { type: 'array', items: { type: 'integer' } },
                        angle: { type: 'string' },
                        step: { type: 'integer' },
                      },
                      required: ['gate', 'targets', 'step'],
                    },
                  },
                  expected: {
                    type: 'object',
                    properties: {
                      finalState: { type: 'string' },
                      minProbability: { type: 'number' },
                      phaseDeg: { type: 'number' },
                      qasmIncludes: { type: 'array', items: { type: 'string' } },
                      backendTopState: { type: 'string' },
                    },
                    required: ['finalState', 'minProbability'],
                  },
                },
                required: ['id', 'name', 'gates', 'runInverse', 'expected'],
              },
            },
          },
          required: ['suiteName', 'qubits', 'tests'],
        },
      });

      const parsed = JSON.parse(aiResult.text) as {
        suiteName?: string;
        qubits?: number;
        tests?: Array<{
          id?: string;
          name?: string;
          runInverse?: boolean;
          gates?: Array<{
            gate?: string;
            targets?: number[];
            controls?: number[];
            angle?: string;
            step?: number;
          }>;
          expected?: {
            finalState?: string;
            minProbability?: number;
            phaseDeg?: number;
            qasmIncludes?: string[];
            backendTopState?: string;
          };
        }>;
      };

      const safeQubits = Math.min(4, Math.max(1, Number(parsed.qubits) || 2));
      const sanitizeBitstring = (rawState: unknown): string | undefined => {
        if (typeof rawState !== 'string') return undefined;
        const bitsOnly = rawState.replace(/[^01]/g, '');
        if (!bitsOnly) return undefined;
        return bitsOnly.padStart(safeQubits, '0').slice(-safeQubits);
      };

      const formattedTests = (parsed.tests ?? []).map((t, tIdx) => {
        const cleanTopState = sanitizeBitstring(t.expected?.backendTopState);
        return {
          id: (t.id || `AI_TEST_${tIdx + 1}`).toUpperCase().replace(/[^A-Z0-9_-]/g, '_'),
          name: t.name || `AI Test ${tIdx + 1}`,
          gates: (t.gates ?? []).map((g, gIdx) => ({
            gate: String(g.gate || 'H').toUpperCase(),
            targets: Array.isArray(g.targets) && g.targets.length > 0 ? g.targets : [0],
            ...(Array.isArray(g.controls) && g.controls.length > 0 ? { controls: g.controls } : {}),
            ...(g.angle ? { params: { angle: g.angle } } : {}),
            step: typeof g.step === 'number' ? g.step : gIdx + 1,
          })),
          runInverse: Boolean(t.runInverse),
          expected: {
            finalState: sanitizeBitstring(t.expected?.finalState) ?? '0'.repeat(safeQubits),
            minProbability:
              typeof t.expected?.minProbability === 'number'
                ? Math.min(1, Math.max(0.01, t.expected.minProbability))
                : 0.999,
            ...(typeof t.expected?.phaseDeg === 'number' ? { phaseDeg: t.expected.phaseDeg } : {}),
            ...(Array.isArray(t.expected?.qasmIncludes) && t.expected.qasmIncludes.length > 0
              ? { qasmIncludes: t.expected.qasmIncludes }
              : {}),
            ...(cleanTopState ? { backendTopState: cleanTopState } : {}),
          },
        };
      });

      if (formattedTests.length === 0) {
        res.status(422).json({
          error:
            lang === 'en'
              ? 'Gemini could not extract any test cases from that prompt. Please specify gates and expected final state.'
              : 'Gemini belum dapat mengekstrak kasus uji dari prompt tersebut. Sebutkan gerbang dan hasil yang diharapkan.',
        });
        return;
      }

      res.json({
        modelUsed: aiResult.model,
        suite: {
          suiteName: parsed.suiteName || 'AI Generated Quantum Test Suite',
          qubits: safeQubits,
          defaultBackend: {
            enabled: defaultBackendEnabled,
            shots,
          },
          tests: formattedTests,
        },
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      const overloaded = isOverloadOrQuotaError(err);
      console.error('[KuantumLab AI Parse Error]:', detail);
      res.status(overloaded ? 503 : 502).json({
        error: overloaded
          ? lang === 'en'
            ? `Gemini server is currently busy after retry & fallback (${detail}). You can retry shortly or run Preset Suites / JSON Editor immediately.`
            : `Server Gemini sedang padat setelah percobaan ulang & model cadangan (${detail}). Coba sebentar lagi atau jalankan Preset Suites / Editor JSON.`
          : lang === 'en'
            ? `Failed to generate test suite with Gemini: ${detail}`
            : `Gagal menyusun skenario tes dengan Gemini: ${detail}`,
      });
    }
  });

  app.post('/api/ai/analyze-failure', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      failureReport?: { testId?: string; [k: string]: unknown };
      focusChecks?: string[];
      lang?: unknown;
    };
    const lang: 'id' | 'en' = body.lang === 'en' ? 'en' : 'id';

    if (!body.failureReport || !body.failureReport.testId) {
      res.status(400).json({
        error:
          lang === 'en'
            ? 'Invalid payload: failureReport.testId is required.'
            : 'Payload tidak valid: field failureReport.testId wajib disertakan.',
      });
      return;
    }

    if (!enforceAiRateLimit(req, res, lang)) {
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          lang === 'en'
            ? 'GEMINI_API_KEY is not configured in server Secrets yet. Add it in Settings > Secrets to enable AI failure diagnostics.'
            : 'GEMINI_API_KEY belum dikonfigurasi di Secrets server. Tambahkan melalui Settings > Secrets untuk mengaktifkan analisis AI.',
      });
      return;
    }

    try {
      const userPrompt = [
        lang === 'en'
          ? 'Analyze the following KuantumLab autopilot test failure report:'
          : 'Analisis laporan kegagalan pengujian autopilot KuantumLab berikut:',
        body.focusChecks ? `\nFocus checks:\n${JSON.stringify(body.focusChecks, null, 2)}` : '',
        `\nFailureDiagnosticPayload:\n${JSON.stringify(body.failureReport, null, 2)}`,
      ].join('\n');

      const aiResult = await createAiInteractionWithFallback(ai, {
        systemInstruction: buildDiagnosticSystemPrompt(lang),
        input: userPrompt,
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            suspectedCauses: {
              type: 'array',
              items: { type: 'string' },
            },
            qasmOrInverseFixes: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: ['summary', 'suspectedCauses', 'qasmOrInverseFixes'],
        },
      });

      const parsed = JSON.parse(aiResult.text) as {
        summary?: string;
        suspectedCauses?: string[];
        qasmOrInverseFixes?: string[];
      };

      res.json({
        testId: body.failureReport.testId,
        modelUsed: aiResult.model,
        summary: parsed.summary ?? (lang === 'en' ? 'Analysis completed.' : 'Analisis selesai.'),
        suspectedCauses: parsed.suspectedCauses ?? [],
        qasmOrInverseFixes: parsed.qasmOrInverseFixes ?? [],
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      const overloaded = isOverloadOrQuotaError(err);
      console.error('[KuantumLab AI Diagnostic Error]:', detail);
      res.status(overloaded ? 503 : 502).json({
        error:
          lang === 'en'
            ? `AI diagnostic request failed: ${detail}`
            : `Gagal menjalankan analisis AI untuk laporan kegagalan: ${detail}`,
      });
    }
  });

  return app;
}

async function startServer() {
  const app = createApiApp();
  const isNonHtmlAssetPath = (reqPath: string) =>
    reqPath === '/pwa-entry-point-loaded' ||
    /\.(?:webmanifest|json|js|mjs|css|map|png|jpe?g|webp|svg|ico|woff2?)$/i.test(reqPath);

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (isNonHtmlAssetPath(req.path)) {
        res.status(404).end();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.get('*', async (req: Request, res: Response, next) => {
      if (isNonHtmlAssetPath(req.path)) {
        res.status(404).end();
        return;
      }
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

const isDirectEntry =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectEntry && !process.env.VERCEL) {
  startServer();
}
