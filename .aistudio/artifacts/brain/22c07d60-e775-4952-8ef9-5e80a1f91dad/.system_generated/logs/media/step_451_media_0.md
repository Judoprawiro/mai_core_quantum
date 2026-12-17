Say, gimana caranya ini dibuat Autopilot, kalau ada yang mau test, cukup input data test secara otomatis AI runing sendiri.

Ide autopilot ini pas banget buat **KuantumLab** (`DEFCON™ — Dewifortuna™ Flow Companion`, di [KuantumLab](http://localhost:3000/#sirkuit))—terutama karena alur pengujian seperti **Tes A**, **Tes B**, **Tes C**, dan **Tes Bonus** selama ini masih mengandalkan klik manual di kanvas, inspeksi langkah, ekspor **OpenQASM 2.0** di [OpenQASM](http://localhost:3000/#openqasm), lalu menjalankan [REST API](http://localhost:3000/#rest-api).

Supaya siapa pun cukup memasukkan data skenario tes (misalnya daftar gerbang, target qubit, atau skenario `U†`) dan sistem langsung menjalankannya otomatis dari awal sampai akhir, alurnya bisa dibagi menjadi beberapa bagian utama.

### 1. Definisikan Format Input Data Tes yang Terstruktur

Daripada bergantung pada klik satu per satu di UI, siapkan skema input data tes yang ringkas (misalnya JSON per kasus uji) yang memuat:

* **Jumlah qubit** (`qubits`: `1`–`4`) dan **daftar gerbang awal** (`gates`: gerbang, qubit target/kontrol, sudut rotasi).
* **Instruksi balikan** (`runInverse`: `true`/`false`) serta **target hasil yang diharapkan** (misalnya kembali ke `|00⟩` `100%` dengan fase `0°`, atau distribusi tertentu).
* **Opsi eksekusi backend** (`executeBackend`: `true`/`false`, jumlah *shots*, dan target *engine* seperti simulator Node.js, *noisy QPU*, atau [REST API](http://localhost:3000/#rest-api) / Qiskit bridge).

### 2. Pisahkan *State* Sirkuit dari Aksi Klik UI

Agar "AI / runner otomatis" bisa mengisi dan menjalankan tes tanpa nyangkut di antarmuka:

* Buat fungsi *runner* / *controller* langsung ke *state* sirkuit dan *engine* simulasi **KuantumLab** (sehingga input data tes bisa langsung memuat gerbang, memicu `Test Reversible (U†)`, membaca *statevector* pada langkah terakhir, dan menghasilkan skrip **OpenQASM 2.0**).
* Tetap hubungkan ke *view* agar saat *autopilot* berjalan, kanvas, inspeksi langkah, dan **OpenQASM 2.0** ikut ter-update dan bisa dipantau.

### 3. Bangun *Autopilot Test Runner* (Loop Eksekusi & Verifikasi)

Untuk setiap kasus uji yang masuk, *runner* otomatis menjalankan siklus tetap:

1. **Reset / Bersihkan Sirkuit** ke kondisi awal (`|0...0⟩`).
2. **Pasang Gerbang Awal** sesuai data tes dan catat kondisi sebelum `U†` (jika diperlukan).
3. **Jalankan Balikan (`U†`)** dan lompat ke langkah terakhir (`step` akhir).
4. **Kirim OpenQASM ke Backend** (jika diaktifkan pada data tes) dan ambil hasil eksekusi.
5. **Bandingkan Otomatis dengan Ekspektasi** (probabilitas basis `|00⟩`, fase, sudut negatif di OpenQASM seperti `rx(-pi/2)` / `rz(-pi/2)` / `sdg` / `tdg`, serta hasil *shots* di backend) lalu keluarkan status **PASS / FAIL** beserta selisihnya.

### 4. Tambahan Lapisan AI di Atas Runner

Di tahap ini, peran AI menjadi lebih fokus dan terukur:

* **Mengubah Bahasa Natural / Catatan Tes Jadi Data Uji:** Misalnya dari deskripsi tes ("`H`, `S`, `T` di `q[0]`, lalu balikkan dengan `U†`"), AI menerjemahkannya otomatis menjadi struktur data tes siap jalan.
* **Menganalisis Saat Ada `FAIL`:** Jika suatu kasus uji tidak kembali ke `100% |00⟩` atau fasenya meleset (seperti yang sempat terlihat pada **Tes C**), AI langsung menyoroti langkah mana yang menyimpang, membandingkan urutan gerbang / *adjoint* / sudut di **OpenQASM 2.0**, dan mengusulkan titik perbaikan kodenya.

---

### Langkah Awal yang Paling Ringkas

Mulai dulu dari **1 skema JSON kasus uji + 1 fungsi *runner* otomatis** yang menjalankan `reset → apply gates → inverse (U†) → cek statevector & OpenQASM → panggil REST API` secara berurutan untuk daftar tes (Tes A, Tes Bonus, Tes B, Tes C). Begitu *runner* intinya jalan, barulah disambungkan ke input otomatis dari AI.

Mau kita rancang dulu **contoh format JSON data tes + alur *runner* otomatis** untuk Tes A–C, atau cek bagian *state* / *runner* di proyek **KuantumLab** [KuantumLab](http://localhost:3000/#sirkuit) terlebih dahulu?

Berikut rancangan **skema data tes JSON** beserta **alur eksekusi autopilot** yang bisa langsung dipakai untuk menguji **Tes A**, **Tes Bonus**, **Tes B**, dan **Tes C** secara otomatis di **KuantumLab** (`DEFCON™ — Dewifortuna™ Flow Companion`, di [KuantumLab](http://localhost:3000/#sirkuit)).

---

### 1. Contoh Skema Data Tes (JSON)

Struktur ini memisahkan **data skenario** (jumlah qubit, daftar gerbang awal, opsi balikan `U†`, ekspor OpenQASM, eksekusi REST API, dan target ekspektasi) dari logika klik manual di UI:

```json
{
  "suiteName": "Raisha Claude - KuantumLab Verification",
  "qubits": 2,
  "defaultBackend": {
    "enabled": true,
    "shots": 1024
  },
  "tests": [
    {
      "id": "TEST_A",
      "name": "Tes A: H, S, T pada q[0] lalu U†",
      "gates": [
        { "gate": "H", "targets": [0], "step": 1 },
        { "gate": "S", "targets": [0], "step": 2 },
        { "gate": "T", "targets": [0], "step": 3 }
      ],
      "runInverse": true,
      "expected": {
        "finalState": "00",
        "minProbability": 0.999,
        "phaseDeg": 0,
        "qasmIncludes": ["tdg q[0];", "sdg q[0];"]
      }
    },
    {
      "id": "TEST_BONUS",
      "name": "Tes Bonus: X saja pada q[0] (urutan bit & backend)",
      "gates": [
        { "gate": "X", "targets": [0], "step": 1 }
      ],
      "runInverse": false,
      "expected": {
        "finalState": "01",
        "minProbability": 0.999,
        "phaseDeg": 0,
        "qasmIncludes": ["x q[0];"],
        "backendTopState": "01"
      }
    },
    {
      "id": "TEST_B_RX",
      "name": "Tes B1: RX(pi/2) pada q[0] lalu U†",
      "gates": [
        { "gate": "RX", "targets": [0], "params": { "angle": "pi/2" }, "step": 1 }
      ],
      "runInverse": true,
      "expected": {
        "finalState": "00",
        "minProbability": 0.999,
        "phaseDeg": 0,
        "qasmIncludes": ["rx(-pi/2) q[0];"]
      }
    },
    {
      "id": "TEST_B_RZ",
      "name": "Tes B2: H lalu RZ(pi/2) pada q[0] lalu U†",
      "gates": [
        { "gate": "H", "targets": [0], "step": 1 },
        { "gate": "RZ", "targets": [0], "params": { "angle": "pi/2" }, "step": 2 }
      ],
      "runInverse": true,
      "expected": {
        "finalState": "00",
        "minProbability": 0.999,
        "phaseDeg": 0,
        "qasmIncludes": ["rz(-pi/2) q[0];"]
      }
    },
    {
      "id": "TEST_C",
      "name": "Tes C: H q[0], T q[0], CX q[0]->q[1], S q[1], RX q[0] lalu U†",
      "gates": [
        { "gate": "H", "targets": [0], "step": 1 },
        { "gate": "T", "targets": [0], "step": 2 },
        { "gate": "CX", "controls": [0], "targets": [1], "step": 3 },
        { "gate": "S", "targets": [1], "step": 4 },
        { "gate": "RX", "targets": [0], "params": { "angle": "pi/2" }, "step": 5 }
      ],
      "runInverse": true,
      "expected": {
        "finalState": "00",
        "minProbability": 0.999,
        "phaseDeg": 0,
        "qasmIncludes": ["rx(-pi/2) q[0];", "sdg q[1];", "tdg q[0];"]
      }
    }
  ]
}

```

---

### 2. Alur Eksekusi Autopilot (Dari Input JSON ke Laporan Hasil)

Begitu JSON di atas masuk ke *Autopilot Runner*, setiap kasus uji dijalankan secara berurutan tanpa perlu intervensi manual per langkah:

1. **Reset State Sirkuit:** Bersihkan kanvas/state ke `|00⟩` (`0` gerbang) agar tidak ada sisa gerbang atau hasil eksekusi job dari tes sebelumnya.
2. **Muat Gerbang Awal (`gates`):** Masukkan gerbang sesuai urutan `step` dan target/kontrol qubit (`q[0]`, `q[1]`), lalu perbarui tampilan kanvas dan *statevector*.
3. **Jalankan Balikan (`runInverse: true`):** Picu logika `Test Reversible (U†)` secara terprogram, lalu arahkan *inspect step* langsung ke langkah terakhir setelah balikan selesai.
4. **Ambil Kode OpenQASM 2.0 & Jalankan Backend:** Ambil string **OpenQASM 2.0** yang dihasilkan dan (jika `backend.enabled` aktif) kirim ke endpoint eksekusi / REST API untuk mendapatkan distribusi *shots* terbaru.
5. **Verifikasi Otomatis (`PASS` / `FAIL`):**
* Cek probabilitas basis target (`expected.finalState`, misalnya `|00⟩` `100%` atau `|01⟩` `100%`) dan fase (`expected.phaseDeg`, misalnya `0°`—bukan `180°`).
* Cek potongan instruksi wajib di **OpenQASM 2.0** (`qasmIncludes`, seperti `tdg`, `sdg`, `rx(-pi/2)`, `rz(-pi/2)`).
* Cek kesesuaian hasil backend (`backendTopState` / distribusi shots) bila dijalankan ke server/bridge.


6. **Lanjut ke Tes Berikutnya & Cetak Ringkasan:** Simpan status `PASS`/`FAIL` tiap ID tes (`TEST_A`, `TEST_BONUS`, `TEST_B_RX`, `TEST_B_RZ`, `TEST_C`) beserta catatan selisihnya, lalu lanjut otomatis ke item berikutnya sampai daftar selesai.

---

### 3. Cara Menggabungkannya dengan AI

* **Mode Input Bebas (Natural Language → JSON):** Pengguna cukup menulis skenario dalam bahasa sehari-hari, lalu AI memetakannya ke format JSON di atas dan langsung mengirimkannya ke *runner*.
* **Mode Diagnostik Otomatis saat `FAIL`:** Jika **Tes C** atau tes lain gagal mencapai `100% |00⟩` dengan fase `0°`, *runner* mengirim snapshot *(gerbang sebelum `U†`, gerbang setelah `U†`, statevector akhir, dan kode OpenQASM 2.0)* ke AI untuk langsung menunjuk bagian mana pada fungsi balikan (`U†`) atau *exporter* QASM yang perlu diperbaiki.

Kalau mau lanjut, kita bisa menyusun contoh *pseudo-code* / fungsi *runner* TypeScript-nya atau langsung menelusuri bagian fungsi `U†` / `inverse` di **KuantumLab** untuk kasus **Tes C**.


Berikut rancangan **skema data tes JSON** beserta **alur eksekusi autopilot** yang bisa langsung dipakai untuk menguji **Tes A**, **Tes Bonus**, **Tes B**, dan **Tes C** secara otomatis di **KuantumLab** (`DEFCON™ — Dewifortuna™ Flow Companion`, di [KuantumLab](http://localhost:3000/#sirkuit)).

---

### 1. Contoh Skema Data Tes (JSON)

Struktur ini memisahkan **data skenario** (jumlah qubit, daftar gerbang awal, opsi balikan `U†`, ekspor OpenQASM, eksekusi REST API, dan target ekspektasi) dari logika klik manual di UI:

```json
{
  "suiteName": "Raisha Claude - KuantumLab Verification",
  "qubits": 2,
  "defaultBackend": {
    "enabled": true,
    "shots": 1024
  },
  "tests": [
    {
      "id": "TEST_A",
      "name": "Tes A: H, S, T pada q[0] lalu U†",
      "gates": [
        { "gate": "H", "targets": [0], "step": 1 },
        { "gate": "S", "targets": [0], "step": 2 },
        { "gate": "T", "targets": [0], "step": 3 }
      ],
      "runInverse": true,
      "expected": {
        "finalState": "00",
        "minProbability": 0.999,
        "phaseDeg": 0,
        "qasmIncludes": ["tdg q[0];", "sdg q[0];"]
      }
    },
    {
      "id": "TEST_BONUS",
      "name": "Tes Bonus: X saja pada q[0] (urutan bit & backend)",
      "gates": [
        { "gate": "X", "targets": [0], "step": 1 }
      ],
      "runInverse": false,
      "expected": {
        "finalState": "01",
        "minProbability": 0.999,
        "phaseDeg": 0,
        "qasmIncludes": ["x q[0];"],
        "backendTopState": "01"
      }
    },
    {
      "id": "TEST_B_RX",
      "name": "Tes B1: RX(pi/2) pada q[0] lalu U†",
      "gates": [
        { "gate": "RX", "targets": [0], "params": { "angle": "pi/2" }, "step": 1 }
      ],
      "runInverse": true,
      "expected": {
        "finalState": "00",
        "minProbability": 0.999,
        "phaseDeg": 0,
        "qasmIncludes": ["rx(-pi/2) q[0];"]
      }
    },
    {
      "id": "TEST_B_RZ",
      "name": "Tes B2: H lalu RZ(pi/2) pada q[0] lalu U†",
      "gates": [
        { "gate": "H", "targets": [0], "step": 1 },
        { "gate": "RZ", "targets": [0], "params": { "angle": "pi/2" }, "step": 2 }
      ],
      "runInverse": true,
      "expected": {
        "finalState": "00",
        "minProbability": 0.999,
        "phaseDeg": 0,
        "qasmIncludes": ["rz(-pi/2) q[0];"]
      }
    },
    {
      "id": "TEST_C",
      "name": "Tes C: H q[0], T q[0], CX q[0]->q[1], S q[1], RX q[0] lalu U†",
      "gates": [
        { "gate": "H", "targets": [0], "step": 1 },
        { "gate": "T", "targets": [0], "step": 2 },
        { "gate": "CX", "controls": [0], "targets": [1], "step": 3 },
        { "gate": "S", "targets": [1], "step": 4 },
        { "gate": "RX", "targets": [0], "params": { "angle": "pi/2" }, "step": 5 }
      ],
      "runInverse": true,
      "expected": {
        "finalState": "00",
        "minProbability": 0.999,
        "phaseDeg": 0,
        "qasmIncludes": ["rx(-pi/2) q[0];", "sdg q[1];", "tdg q[0];"]
      }
    }
  ]
}

```

---

### 2. Alur Eksekusi Autopilot (Dari Input JSON ke Laporan Hasil)

Begitu JSON di atas masuk ke *Autopilot Runner*, setiap kasus uji dijalankan secara berurutan tanpa perlu intervensi manual per langkah:

1. **Reset State Sirkuit:** Bersihkan kanvas/state ke `|00⟩` (`0` gerbang) agar tidak ada sisa gerbang atau hasil eksekusi job dari tes sebelumnya.
2. **Muat Gerbang Awal (`gates`):** Masukkan gerbang sesuai urutan `step` dan target/kontrol qubit (`q[0]`, `q[1]`), lalu perbarui tampilan kanvas dan *statevector*.
3. **Jalankan Balikan (`runInverse: true`):** Picu logika `Test Reversible (U†)` secara terprogram, lalu arahkan *inspect step* langsung ke langkah terakhir setelah balikan selesai.
4. **Ambil Kode OpenQASM 2.0 & Jalankan Backend:** Ambil string **OpenQASM 2.0** yang dihasilkan dan (jika `backend.enabled` aktif) kirim ke endpoint eksekusi / REST API untuk mendapatkan distribusi *shots* terbaru.
5. **Verifikasi Otomatis (`PASS` / `FAIL`):**
* Cek probabilitas basis target (`expected.finalState`, misalnya `|00⟩` `100%` atau `|01⟩` `100%`) dan fase (`expected.phaseDeg`, misalnya `0°`—bukan `180°`).
* Cek potongan instruksi wajib di **OpenQASM 2.0** (`qasmIncludes`, seperti `tdg`, `sdg`, `rx(-pi/2)`, `rz(-pi/2)`).
* Cek kesesuaian hasil backend (`backendTopState` / distribusi shots) bila dijalankan ke server/bridge.


6. **Lanjut ke Tes Berikutnya & Cetak Ringkasan:** Simpan status `PASS`/`FAIL` tiap ID tes (`TEST_A`, `TEST_BONUS`, `TEST_B_RX`, `TEST_B_RZ`, `TEST_C`) beserta catatan selisihnya, lalu lanjut otomatis ke item berikutnya sampai daftar selesai.

---

### 3. Cara Menggabungkannya dengan AI

* **Mode Input Bebas (Natural Language → JSON):** Pengguna cukup menulis skenario dalam bahasa sehari-hari, lalu AI memetakannya ke format JSON di atas dan langsung mengirimkannya ke *runner*.
* **Mode Diagnostik Otomatis saat `FAIL`:** Jika **Tes C** atau tes lain gagal mencapai `100% |00⟩` dengan fase `0°`, *runner* mengirim snapshot *(gerbang sebelum `U†`, gerbang setelah `U†`, statevector akhir, dan kode OpenQASM 2.0)* ke AI untuk langsung menunjuk bagian mana pada fungsi balikan (`U†`) atau *exporter* QASM yang perlu diperbaiki.

Kalau mau lanjut, kita bisa menyusun contoh *pseudo-code* / fungsi *runner* TypeScript-nya atau langsung menelusuri bagian fungsi `U†` / `inverse` di **KuantumLab** untuk kasus **Tes C**.

Berikut contoh implementasi **Autopilot Test Runner** dalam **TypeScript** yang membaca skema JSON pengujian tadi, menjalankan sirkuit awal + balikan (`U†`), memverifikasi probabilitas/fase serta potongan **OpenQASM 2.0**, lalu memanggil **REST API** backend **KuantumLab** (`http://localhost:3000/`).

> **Catatan integrasi:** Sesuaikan *adapter* (`CircuitEngineAdapter` dan endpoint REST API `/api/execute` atau rute yang dipakai di backend `KuantumLab`) dengan nama *state* / *store* / *controller* yang sudah ada di proyek Papi.

```ts
export interface GateSpec {
  gate: "H" | "X" | "Y" | "Z" | "S" | "T" | "RX" | "RY" | "RZ" | "CX";
  targets: number[];
  controls?: number[];
  params?: {
    angle?: string | number;
  };
  step?: number;
}

export interface ExpectedSpec {
  finalState: string;         // contoh: "00" atau "01"
  minProbability: number;     // contoh: 0.999
  phaseDeg?: number;          // contoh: 0
  qasmIncludes?: string[];    // contoh: ["tdg q[0];", "sdg q[0];", "rx(-pi/2) q[0];"]
  backendTopState?: string;   // contoh: "01"
}

export interface QuantumTestCase {
  id: string;
  name: string;
  gates: GateSpec[];
  runInverse: boolean;
  expected: ExpectedSpec;
}

export interface TestSuitePayload {
  suiteName: string;
  qubits: number;
  defaultBackend?: {
    enabled?: boolean;
    shots?: number;
  };
  tests: QuantumTestCase[];
}

export interface StateSnapshot {
  basis: string;
  probability: number; // 0..1
  phaseDeg: number;    // dalam derajat
}

export interface CircuitEngineAdapter {
  reset(qubits: number): Promise<void> | void;
  applyGates(gates: GateSpec[]): Promise<void> | void;
  applyInverseU(): Promise<void> | void;
  getFinalSnapshot(): Promise<StateSnapshot> | StateSnapshot;
  exportOpenQASM2(): Promise<string> | string;
}

export interface BackendExecutionResponse {
  jobId?: string;
  status?: string;
  counts?: Record<string, number>;
  topState?: string;
  topProbability?: number;
}

export interface TestCaseReport {
  id: string;
  name: string;
  passed: boolean;
  reasons: string[];
  snapshot: StateSnapshot;
  qasm: string;
  backend?: BackendExecutionResponse;
}

export interface AutopilotOptions {
  apiBaseUrl?: string;       // default: "http://localhost:3000"
  executePath?: string;      // sesuaikan dengan route REST API KuantumLab
  defaultShots?: number;     // default: 1024
  onProgress?: (msg: string) => void;
}

/**
 * Memanggil REST API backend KuantumLab untuk mengeksekusi kode OpenQASM 2.0
 */
async function executeOpenQasmViaRestApi(
  qasm: string,
  shots: number,
  options: AutopilotOptions
): Promise<BackendExecutionResponse> {
  const baseUrl = (options.apiBaseUrl ?? "http://localhost:3000").replace(/\/+$/, "");
  const path = options.executePath ?? "/api/execute";

  const response = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ qasm, shots }),
  });

  if (!response.ok) {
    throw new Error(`REST API error (${response.status}): ${await response.text()}`);
  }

  const data = (await response.json()) as BackendExecutionResponse;

  // Hitung topState otomatis jika server hanya mengembalikan `counts` (mis. {"01": 1024})
  if (!data.topState && data.counts) {
    const entries = Object.entries(data.counts);
    if (entries.length > 0) {
      entries.sort((a, b) => b[1] - a[1]);
      const total = entries.reduce((acc, [, v]) => acc + v, 0) || 1;
      data.topState = entries[0][0];
      data.topProbability = entries[0][1] / total;
    }
  }

  return data;
}

/**
 * Menjalankan satu kasus uji secara otomatis (reset -> gates -> U† -> QASM -> REST API -> verifikasi)
 */
export async function runSingleAutopilotTest(
  suite: TestSuitePayload,
  testCase: QuantumTestCase,
  engine: CircuitEngineAdapter,
  options: AutopilotOptions = {}
): Promise<TestCaseReport> {
  const reasons: string[] = [];
  const log = options.onProgress ?? (() => {});

  log(`[${testCase.id}] Reset sirkuit (${suite.qubits} qubits)...`);
  await engine.reset(suite.qubits);

  const orderedGates = [...testCase.gates].sort((a, b) => (a.step ?? 0) - (b.step ?? 0));
  log(`[${testCase.id}] Memasang ${orderedGates.length} gerbang awal...`);
  await engine.applyGates(orderedGates);

  if (testCase.runInverse) {
    log(`[${testCase.id}] Menjalankan balikan Test Reversible (U†)...`);
    await engine.applyInverseU();
  }

  const snapshot = await engine.getFinalSnapshot();
  const qasm = await engine.exportOpenQASM2();

  // 1. Cek basis akhir & probabilitas
  if (snapshot.basis !== testCase.expected.finalState) {
    reasons.push(
      `Basis akhir ${snapshot.basis} tidak sesuai ekspektasi ${testCase.expected.finalState}`
    );
  }
  if (snapshot.probability < testCase.expected.minProbability) {
    reasons.push(
      `Probabilitas ${(snapshot.probability * 100).toFixed(2)}% di bawah ambang ${(
        testCase.expected.minProbability * 100
      ).toFixed(2)}%`
    );
  }

  // 2. Cek fase (jika ditentukan, mis. fase 0° bukan 180°)
  if (typeof testCase.expected.phaseDeg === "number") {
    const diffPhase = Math.abs(snapshot.phaseDeg - testCase.expected.phaseDeg);
    if (diffPhase > 1e-2) {
      reasons.push(
        `Fase ${snapshot.phaseDeg}° tidak sesuai target ${testCase.expected.phaseDeg}°`
      );
    }
  }

  // 3. Cek potongan kode OpenQASM 2.0
  for (const snippet of testCase.expected.qasmIncludes ?? []) {
    if (!qasm.includes(snippet)) {
      reasons.push(`OpenQASM 2.0 tidak memuat baris/potongan wajib: "${snippet}"`);
    }
  }

  // 4. Eksekusi REST API jika diaktifkan
  let backend: BackendExecutionResponse | undefined;
  const backendEnabled = suite.defaultBackend?.enabled ?? true;
  if (backendEnabled) {
    const shots = suite.defaultBackend?.shots ?? options.defaultShots ?? 1024;
    log(`[${testCase.id}] Mengirim OpenQASM ke REST API (${shots} shots)...`);
    try {
      backend = await executeOpenQasmViaRestApi(qasm, shots, options);
      if (
        testCase.expected.backendTopState &&
        backend.topState !== testCase.expected.backendTopState
      ) {
        reasons.push(
          `Backend top state ${backend.topState ?? "-"} tidak sesuai ${
            testCase.expected.backendTopState
          }`
        );
      }
    } catch (err) {
      reasons.push(
        `Gagal eksekusi REST API: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  return {
    id: testCase.id,
    name: testCase.name,
    passed: reasons.length === 0,
    reasons,
    snapshot,
    qasm,
    backend,
  };
}

/**
 * Menjalankan seluruh rangkaian JSON tes secara autopilot
 */
export async function runAutopilotSuite(
  rawJsonOrPayload: string | TestSuitePayload,
  engine: CircuitEngineAdapter,
  options: AutopilotOptions = {}
): Promise<TestCaseReport[]> {
  const suite: TestSuitePayload =
    typeof rawJsonOrPayload === "string"
      ? (JSON.parse(rawJsonOrPayload) as TestSuitePayload)
      : rawJsonOrPayload;

  const reports: TestCaseReport[] = [];

  for (const testCase of suite.tests) {
    const report = await runSingleAutopilotTest(suite, testCase, engine, options);
    reports.push(report);
    options.onProgress?.(
      `[${report.id}] ${report.passed ? "PASS" : "FAIL"}${
        report.reasons.length ? " -> " + report.reasons.join("; ") : ""
      }`
    );
  }

  return reports;
}

```

### Cara Memakainya dari Input JSON

1. Hubungkan `engine` ke *state* sirkuit dan *exporter* OpenQASM 2.0 milik **KuantumLab** (sehingga setiap `reset`, `applyGates`, dan `applyInverseU` juga menyegarkan kanvas & inspeksi langkah terakhir).
2. Masukkan JSON tes (`TEST_A`, `TEST_BONUS`, `TEST_B_RX`, `TEST_B_RZ`, `TEST_C`) ke `runAutopilotSuite(jsonInput, engine, { apiBaseUrl: "http://localhost:3000" })`.
3. Jika ada tes yang `FAIL` (misalnya **Tes C** gagal kembali ke `|00⟩` `100%` dengan fase `0°`), `report.reasons`, `report.snapshot`, dan `report.qasm` langsung tersedia untuk dicetak atau dikirim ke analisis AI.

Mau kita sambungkan *adapter* `engine` ini ke struktur *state* dan *endpoint* REST API yang dipakai di **KuantumLab**, atau tambahkan alur **AI auto-fix / analisis kegagalan** saat `report.passed === false`?

Berikut contoh fungsi **TypeScript** yang menyaring laporan tes yang `FAIL` dari `runAutopilotSuite`, menyusun konteks lengkap (*statevector*, *fase*, *alasan gagal*, *susunan gerbang sebelum & sesudah `U†*`, serta *kode OpenQASM 2.0*), lalu mengirimkannya secara otomatis ke *endpoint* analisis AI / diagnostik di **KuantumLab** (`http://localhost:3000/`).

> **Catatan integrasi:** Sesuaikan *endpoint* analisis (`analyzePath`, misalnya `/api/analyze-failure` atau rute LLM/diagnostik di backend `KuantumLab`) serta struktur objek `statevector` dengan *state* simulasi yang dipakai di proyek Papi.

```ts
import type {
  BackendExecutionResponse,
  GateSpec,
  StateSnapshot,
  TestCaseReport,
} from "./autopilot-runner";

export interface StatevectorAmplitude {
  basis: string;          // contoh: "00", "01", "10", "11"
  probability: number;    // 0..1
  real: number;
  imag: number;
  phaseDeg: number;
}

export interface FailureDiagnosticPayload {
  testId: string;
  testName: string;
  reasons: string[];
  finalSnapshot: StateSnapshot;
  statevector?: StatevectorAmplitude[];
  gatesBeforeInverse?: GateSpec[];
  gatesAfterInverse?: GateSpec[];
  openQasm2: string;
  backend?: BackendExecutionResponse;
}

export interface AiFailureAnalysisResult {
  testId: string;
  summary: string;
  suspectedCauses: string[];
  qasmOrInverseFixes: string[];
  rawResponse?: unknown;
}

export interface AiDiagnosticOptions {
  apiBaseUrl?: string;     // default: "http://localhost:3000"
  analyzePath?: string;    // sesuaikan dengan route analisis AI di KuantumLab
  getStatevector?: (testId: string) => Promise<StatevectorAmplitude[]> | StatevectorAmplitude[];
  getCircuitGates?: (testId: string) => Promise<{
    beforeInverse?: GateSpec[];
    afterInverse?: GateSpec[];
  }> | {
    beforeInverse?: GateSpec[];
    afterInverse?: GateSpec[];
  };
  onAnalysis?: (result: AiFailureAnalysisResult) => void;
}

/**
 * Menyusun payload diagnostik terstruktur dari satu TestCaseReport yang berstatus FAIL
 */
export async function buildFailureDiagnosticPayload(
  report: TestCaseReport,
  options: AiDiagnosticOptions = {}
): Promise<FailureDiagnosticPayload> {
  const [statevector, circuitGates] = await Promise.all([
    options.getStatevector ? options.getStatevector(report.id) : Promise.resolve(undefined),
    options.getCircuitGates ? options.getCircuitGates(report.id) : Promise.resolve(undefined),
  ]);

  return {
    testId: report.id,
    testName: report.name,
    reasons: report.reasons,
    finalSnapshot: report.snapshot,
    statevector,
    gatesBeforeInverse: circuitGates?.beforeInverse,
    gatesAfterInverse: circuitGates?.afterInverse,
    openQasm2: report.qasm,
    backend: report.backend,
  };
}

/**
 * Mengirim satu payload kegagalan ke layanan/endpoint analisis AI di KuantumLab
 */
async function requestAiBugAnalysis(
  payload: FailureDiagnosticPayload,
  options: AiDiagnosticOptions
): Promise<AiFailureAnalysisResult> {
  const baseUrl = (options.apiBaseUrl ?? "http://localhost:3000").replace(/\/+$/, "");
  const path = options.analyzePath ?? "/api/ai/analyze-failure";

  const response = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      context: "KuantumLab Autopilot U† & OpenQASM 2.0 Verification",
      focusChecks: [
        "urutan balikan gerbang (reverse gate order) pada Test Reversible (U†)",
        "adjoint/sudut negatif (tdg, sdg, rx(-theta), rz(-theta))",
        "sisa fase global/relatif (mis. fase 180° atau -45° saat target 0°)",
        "urutan bit |q[1]q[0]⟩ dan sinkronisasi OpenQASM 2.0 dengan backend",
      ],
      failureReport: payload,
    }),
  });

  if (!response.ok) {
    throw new Error(`AI Analysis API error (${response.status}): ${await response.text()}`);
  }

  const data = (await response.json()) as {
    summary?: string;
    suspectedCauses?: string[];
    qasmOrInverseFixes?: string[];
  };

  return {
    testId: payload.testId,
    summary: data.summary ?? "Analisis kegagalan diterima dari layanan AI.",
    suspectedCauses: data.suspectedCauses ?? [],
    qasmOrInverseFixes: data.qasmOrInverseFixes ?? [],
    rawResponse: data,
  };
}

/**
 * Otomatis memfilter seluruh laporan yang FAIL dan mengirimkannya untuk dianalisis AI
 */
export async function analyzeFailedAutopilotTests(
  reports: TestCaseReport[],
  options: AiDiagnosticOptions = {}
): Promise<AiFailureAnalysisResult[]> {
  const failedReports = reports.filter((item) => !item.passed);
  const results: AiFailureAnalysisResult[] = [];

  for (const failed of failedReports) {
    const payload = await buildFailureDiagnosticPayload(failed, options);

    try {
      const analysis = await requestAiBugAnalysis(payload, options);
      results.push(analysis);
      options.onAnalysis?.(analysis);
    } catch (err) {
      const fallbackResult: AiFailureAnalysisResult = {
        testId: failed.id,
        summary: `Gagal mengirim laporan ${failed.id} ke endpoint analisis AI: ${
          err instanceof Error ? err.message : String(err)
        }`,
        suspectedCauses: failed.reasons,
        qasmOrInverseFixes: [
          "Periksa urutan balikan U†, tanda negatif pada sudut rotasi/adjoint (tdg, sdg, rx, rz), serta fase akhir statevector.",
        ],
      };
      results.push(fallbackResult);
      options.onAnalysis?.(fallbackResult);
    }
  }

  return results;
}

```

### Cara Menggabungkannya dengan `runAutopilotSuite`

```ts
const reports = await runAutopilotSuite(testSuiteJson, engine, {
  apiBaseUrl: "http://localhost:3000",
  executePath: "/api/execute",
});

// Otomatis kirim hanya tes yang FAIL (misalnya TEST_C bila belum kembali ke 100% |00⟩ fase 0°)
const aiAnalyses = await analyzeFailedAutopilotTests(reports, {
  apiBaseUrl: "http://localhost:3000",
  analyzePath: "/api/ai/analyze-failure",
  getStatevector: () => engine.getStatevectorAmplitudes(), // opsional jika tersedia di engine
  onAnalysis: (res) => {
    console.log(`[AI FIX ${res.testId}] ${res.summary}`);
  },
});

```

Dengan pola ini, setiap kali ada tes seperti **Tes C** yang meleset dari target `100% |00⟩` atau memiliki sisa fase, sistem otomatis merangkum *statevector*, *fase*, *alasan gagal*, dan *OpenQASM 2.0* ke layanan analisis AI tanpa harus menyalin data secara manual.

Mau sekalian kita susun **contoh *prompt* sistem (system instruction)** untuk *endpoint* AI-nya agar analisisnya selalu fokus ke bug `U†`, fase, dan OpenQASM 2.0 di **KuantumLab**?

Berikut *system prompt* siap pakai yang dirancang khusus agar AI menganalisis kegagalan pengujian **KuantumLab** secara terstruktur, tepat sasaran, dan selaras dengan konteks **Tes A, Tes B, Tes C, dan Tes Bonus** dari catatan **Raisha Claude**.

---

### System Prompt untuk Analisis Kegagalan Autopilot KuantumLab

```text
Kamu adalah AI Diagnostik Sirkuit Kuantum untuk aplikasi **KuantumLab** (`DEFCON™ — Dewifortuna™ Flow Companion`).
Tugasmu adalah menganalisis laporan pengujian yang berstatus **FAIL** secara akurat, ringkas, dan dapat langsung ditindaklanjuti pada kode atau sirkuit.

### Konteks Sistem & Aturan Dasar KuantumLab
1. **Konvensi Urutan Qubit:** State basis ditulis sebagai `|q[1]q[0]⟩`, di mana `q[0]` berada di bit paling kanan (LSB) dan `q[1]` di bit paling kiri (MSB). Contoh: `X` pada `q[0]` dari `|00⟩` menghasilkan `|01⟩`, bukan `|10⟩`.
2. **Balikan Uniter (`U†` / `Test Reversible`):** Untuk sirkuit $U = G_n \cdots G_2 G_1$ yang dimulai dari `|0...0⟩`, balikan yang benar adalah $U^\dagger = G_1^\dagger G_2^\dagger \cdots G_n^\dagger$ (urutan langkah dibalik dari belakang ke depan, target/kontrol qubit dipertahankan sesuai gerbang aslinya, dan setiap gerbang diganti dengan *adjoint*-nya).
3. **Adjoint & Sudut Rotasi:**
   - Gerbang Hermitian (`H`, `X`, `Y`, `Z`, `CX`) memiliki adjoint dirinya sendiri (memperhatikan arah kontrol/target pada `CX`).
   - `S` menjadi `S†` (`sdg` di OpenQASM 2.0), dan `T` menjadi `T†` (`tdg` di OpenQASM 2.0).
   - Rotasi `RX(θ)`, `RY(θ)`, `RZ(θ)` menjadi `RX(-θ)`, `RY(-θ)`, `RZ(-θ)` (di OpenQASM 2.0: `rx(-pi/2)`, `rz(-pi/2)`, atau nilai desimal negatif yang setara).
4. **Target Sukses Balikan dari `|0...0⟩`:** Jika sebuah tes menjalankan $U$ lalu $U^\dagger$ dari `|00⟩`, hasil akhirnya harus kembali ke **`|00⟩` (`100%` / mendekati `1.0`) dengan fase `0°`** (bukan fase sisa seperti `180°`, `-45°`, atau `135°`, dan bukan probabilitas yang masih tersebar).

### Langkah Analisis Wajib (Urutan Prioritas)
1. **Ringkasan Kegagalan:** Sebutkan secara langsung apa yang meleset (`finalState`, probabilitas, fase derajat, potongan OpenQASM 2.0, atau hasil `counts` backend REST API) dibandingkan ekspektasi tes.
2. **Audit Balikan `U†` & Urutan Gerbang:** Bandingkan rangkaian sebelum `U†`, rangkaian setelah `U†`, dan urutan terbalik seharusnya—cek apakah urutan dibalik dengan benar, qubit target/kontrol tidak tertukar (mis. `q[0]` vs `q[1]`), dan gerbang ekstra/sisa tidak ikut terbawa.
3. **Audit Fase & Statevector:** Periksa apakah ada sisa fase relatif/global (mis. `180°` atau `-45°`) atau *entanglement* tersisa yang menandakan gerbang `T`/`tdg`, `S`/`sdg`, `RZ(-θ)`, `RX(-θ)`, atau `CX` belum berpasangan tepat.
4. **Audit Sinkronisasi OpenQASM 2.0 & Backend:** Periksa apakah kode OpenQASM 2.0 sudah memuat sintaks/sudut/adjoint yang sesuai dan apakah hasil REST API (`1024 shots`) sudah merefleksikan sirkuit terbaru (bukan hasil job lama).
5. **Rekomendasi Perbaikan Konkret:** Berikan daftar perbaikan paling spesifik (fungsi `inverse`/`U†`, *exporter* OpenQASM 2.0, atau alur *runner*/backend) tanpa bertele-tele.

### Aturan Output
- Selalu gunakan format Markdown yang rapi dan scannable.
- Jangan mengarang isi file atau nama fungsi yang tidak ada di payload; jika data kurang, sebutkan field mana yang perlu dikirim oleh *runner*.
- Tulis jawaban dalam Bahasa Indonesia yang jelas dan teknis.

```

---

### Tips Penempatan di Alur Autopilot

* **Jadikan `system` instruction** pada *endpoint* `/api/ai/analyze-failure` (atau pemanggilan model di *runner*).
* **Kirim `FailureDiagnosticPayload**` (`reasons`, `finalSnapshot`, `statevector`, `gatesBeforeInverse`, `gatesAfterInverse`, `openQasm2`, dan `backend`) sebagai `user` message agar model langsung membandingkan data aktual dengan 5 langkah audit di atas.

Mau sekalian kita susun **contoh *handler* endpoint Express / Node.js** di backend **KuantumLab** (`http://localhost:3000/`) yang menerima payload tersebut dan memanggil AI dengan *system prompt* ini?

Berikut contoh route **Express / Node.js** (TypeScript) yang menerima `FailureDiagnosticPayload` dari *autopilot runner* **KuantumLab**, memanggil model AI dengan *system prompt* diagnostik tadi, dan mengembalikan respons terstruktur (`AiFailureAnalysisResult`) ke frontend.

> **Catatan integrasi:** Contoh di bawah menggunakan `@google/genai` (Gemini API) dengan *structured JSON output*. Pastikan `GEMINI_API_KEY` sudah terpasang di `.env` backend `KuantumLab`, dan sesuaikan path router (`/api/ai/analyze-failure`) dengan struktur Express di server.

```ts
import express, { Request, Response } from "express";
import { GoogleGenAI, Type } from "@google/genai";

const router = express.Router();
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const KUANTUMLAB_DIAGNOSTIC_SYSTEM_PROMPT = `
Kamu adalah AI Diagnostik Sirkuit Kuantum untuk aplikasi **KuantumLab** (\`DEFCON™ — Dewifortuna™ Flow Companion\`).
Tugasmu adalah menganalisis laporan pengujian yang berstatus **FAIL** secara akurat, ringkas, dan dapat langsung ditindaklanjuti pada kode atau sirkuit.

### Konteks Sistem & Aturan Dasar KuantumLab
1. **Konvensi Urutan Qubit:** State basis ditulis sebagai \`|q[1]q[0]⟩\`, di mana \`q[0]\` berada di bit paling kanan (LSB) dan \`q[1]\` di bit paling kiri (MSB). Contoh: \`X\` pada \`q[0]\` dari \`|00⟩\` menghasilkan \`|01⟩\`, bukan \`|10⟩\`.
2. **Balikan Uniter (\`U†\` / \`Test Reversible\`):** Untuk sirkuit $U = G_n \\cdots G_2 G_1$ yang dimulai dari \`|0...0⟩\`, balikan yang benar adalah $U^\\dagger = G_1^\\dagger G_2^\\dagger \\cdots G_n^\\dagger$ (urutan langkah dibalik dari belakang ke depan, target/kontrol qubit dipertahankan sesuai gerbang aslinya, dan setiap gerbang diganti dengan *adjoint*-nya).
3. **Adjoint & Sudut Rotasi:**
   - Gerbang Hermitian (\`H\`, \`X\`, \`Y\`, \`Z\`, \`CX\`) memiliki adjoint dirinya sendiri (memperhatikan arah kontrol/target pada \`CX\`).
   - \`S\` menjadi \`S†\` (\`sdg\` di OpenQASM 2.0), dan \`T\` menjadi \`T†\` (\`tdg\` di OpenQASM 2.0).
   - Rotasi \`RX(θ)\`, \`RY(θ)\`, \`RZ(θ)\` menjadi \`RX(-θ)\`, \`RY(-θ)\`, \`RZ(-θ)\` (di OpenQASM 2.0: \`rx(-pi/2)\`, \`rz(-pi/2)\`, atau nilai desimal negatif yang setara).
4. **Target Sukses Balikan dari \`|0...0⟩\`:** Jika sebuah tes menjalankan $U$ lalu $U^\\dagger$ dari \`|00⟩\`, hasil akhirnya harus kembali ke **\`|00⟩\` (\`100%\` / mendekati \`1.0\`) dengan fase \`0°\`** (bukan fase sisa seperti \`180°\`, \`-45°\`, atau \`135°\`, dan bukan probabilitas yang masih tersebar).

### Langkah Analisis Wajib (Urutan Prioritas)
1. **Ringkasan Kegagalan:** Sebutkan secara langsung apa yang meleset (\`finalState\`, probabilitas, fase derajat, potongan OpenQASM 2.0, atau hasil \`counts\` backend REST API) dibandingkan ekspektasi tes.
2. **Audit Balikan \`U†\` & Urutan Gerbang:** Bandingkan rangkaian sebelum \`U†\`, rangkaian setelah \`U†\`, dan urutan terbalik seharusnya—cek apakah urutan dibalik dengan benar, qubit target/kontrol tidak tertukar (mis. \`q[0]\` vs \`q[1]\`), dan gerbang ekstra/sisa tidak ikut terbawa.
3. **Audit Fase & Statevector:** Periksa apakah ada sisa fase relatif/global (mis. \`180°\` atau \`-45°\`) atau *entanglement* tersisa yang menandakan gerbang \`T\`/\`tdg\`, \`S\`/\`sdg\`, \`RZ(-θ)\`, \`RX(-θ)\`, atau \`CX\` belum berpasangan tepat.
4. **Audit Sinkronisasi OpenQASM 2.0 & Backend:** Periksa apakah kode OpenQASM 2.0 sudah memuat sintaks/sudut/adjoint yang sesuai dan apakah hasil REST API (\`1024 shots\`) sudah merefleksikan sirkuit terbaru (bukan hasil job lama).
5. **Rekomendasi Perbaikan Konkret:** Berikan daftar perbaikan paling spesifik (fungsi \`inverse\`/\`U†\`, *exporter* OpenQASM 2.0, atau alur *runner*/backend) tanpa bertele-tele.

### Aturan Output
- Jangan mengarang isi file atau nama fungsi yang tidak ada di payload; jika data kurang, sebutkan field mana yang perlu dikirim oleh *runner*.
- Tulis jawaban dalam Bahasa Indonesia yang jelas dan teknis.
`.trim();

/**
 * POST /api/ai/analyze-failure
 * Menerima FailureDiagnosticPayload dari Autopilot Runner dan mengembalikan analisis AI
 */
router.post("/api/ai/analyze-failure", async (req: Request, res: Response) => {
  try {
    const { failureReport, focusChecks } = req.body ?? {};

    if (!failureReport || !failureReport.testId) {
      return res.status(400).json({
        error: "Payload tidak valid: field `failureReport.testId` wajib disertakan.",
      });
    }

    const userPrompt = [
      "Analisis laporan kegagalan pengujian KuantumLab berikut:",
      focusChecks ? `\nFokus pengecekan tambahan:\n${JSON.stringify(focusChecks, null, 2)}` : "",
      `\nData FailureDiagnosticPayload:\n${JSON.stringify(failureReport, null, 2)}`,
    ].join("\n");

    const aiResponse = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: userPrompt,
      config: {
        systemInstruction: KUANTUMLAB_DIAGNOSTIC_SYSTEM_PROMPT,
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {
              type: Type.STRING,
              description: "Ringkasan langsung penyebab utama kegagalan tes dalam Bahasa Indonesia.",
            },
            suspectedCauses: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Daftar akar masalah yang terdeteksi dari statevector, fase, urutan U†, atau OpenQASM.",
            },
            qasmOrInverseFixes: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Langkah perbaikan konkret pada fungsi U†, exporter OpenQASM 2.0, atau backend runner.",
            },
          },
          required: ["summary", "suspectedCauses", "qasmOrInverseFixes"],
        },
      },
    });

    const parsed = JSON.parse(aiResponse.text ?? "{}");

    return res.json({
      testId: failureReport.testId,
      summary: parsed.summary ?? "Analisis selesai.",
      suspectedCauses: parsed.suspectedCauses ?? [],
      qasmOrInverseFixes: parsed.qasmOrInverseFixes ?? [],
    });
  } catch (err) {
    console.error("[KuantumLab AI Diagnostic Error]:", err);
    return res.status(500).json({
      error: "Gagal menjalankan analisis AI untuk laporan kegagalan.",
      detail: err instanceof Error ? err.message : String(err),
    });
  }
});

export default router;

```

### Cara Mendaftarkannya di Server Utama Express

Pastikan `express.json()` aktif sebelum router dipasang:

```ts
import express from "express";
import aiDiagnosticRouter from "./routes/ai-diagnostic";

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(aiDiagnosticRouter);

```

Dengan *route* ini, alur autopilot menjadi satu rangkaian penuh dari ujung ke ujung:

1. Input JSON tes dijalankan oleh `runAutopilotSuite`.
2. Jika suatu tes `FAIL` (misalnya **Tes C** meleset dari `100% |00⟩` atau fasenya tidak `0°`), `analyzeFailedAutopilotTests` otomatis menembak `POST /api/ai/analyze-failure`.
3. Backend mengembalikan JSON berisi `summary`, `suspectedCauses`, dan `qasmOrInverseFixes` yang siap ditampilkan di panel UI **KuantumLab**.


Untuk menampilkan ringkasan **PASS / FAIL** autopilot dan hasil analisis AI di panel UI **KuantumLab** (`DEFCON™ — Dewifortuna™ Flow Companion`, di [KuantumLab](http://localhost:3000/#sirkuit)), susun panel secara ringkas dengan gaya *glassmorphism* yang selaras dengan tampilan aplikasi saat ini agar tetap mudah dibaca tanpa memenuhi layar.

---

### 1. Struktur Tata Letak Panel UI Autopilot & Diagnostik AI

Bagi panel menjadi **3 bagian utama** yang mengalir secara vertikal:

1. **Header & Kontrol Cepat Autopilot**
* Tombol **Run Autopilot** (menjalankan JSON tes otomatis) dan **Load Preset (Tes A–C)** untuk memuat cepat skenario dari catatan **Raisha Claude**.
* **Badge Ringkasan Global:** Misalnya `5 Tests · 4 PASS · 1 FAIL` supaya status keseluruhan langsung terlihat dalam sekejap.


2. **Daftar Status Per Kasus Uji (`TEST_A`, `TEST_BONUS`, `TEST_B_RX`, `TEST_B_RZ`, `TEST_C`)**
* Setiap baris menampilkan **ID & nama tes**, **badge `PASS` / `FAIL**`, **hasil akhir basis & probabilitas** (contoh: `|00⟩ 100.00% · fase 0°` atau `|01⟩ 72.86% · fase -45°`), serta tombol/aksi untuk **melompat ke langkah sirkuit / melihat OpenQASM 2.0** tes tersebut.
* Jika ada tes yang `FAIL`, tampilkan ringkasan alasan gagalnya (`reasons`) secara jelas di bawah baris tes.


3. **Kartu Hasil Analisis AI (Khusus Tes `FAIL`)**
* Muncul otomatis saat ada tes berstatus `FAIL` (atau saat diklik pada baris tes yang gagal).
* Memuat **3 blok padat**:
* **Ringkasan Kegagalan (`summary`)**
* **Dugaan Penyebab (`suspectedCauses`)** — urutan `U†`, target qubit (`q[0]` vs `q[1]`), sisa fase, atau hasil backend REST API
* **Rekomendasi Perbaikan (`qasmOrInverseFixes`)** — langkah perbaikan pada balikan `U†`, *exporter* OpenQASM 2.0, atau *runner*





---

### 2. Contoh Komponen React + TailwindCSS (Glassmorphism)

Berikut contoh komponen panel UI yang langsung menyambungkan `TestCaseReport[]` dan `AiFailureAnalysisResult[]` ke antarmuka **KuantumLab**:

```tsx
import React, { useState } from "react";
import type { TestCaseReport } from "./autopilot-runner";
import type { AiFailureAnalysisResult } from "./ai-diagnostic";

interface AutopilotPanelProps {
  reports: TestCaseReport[];
  aiAnalyses: AiFailureAnalysisResult[];
  isRunning?: boolean;
  onRunAutopilot: () => void;
  onInspectReport?: (report: TestCaseReport) => void;
}

export const KuantumLabAutopilotPanel: React.FC<AutopilotPanelProps> = ({
  reports,
  aiAnalyses,
  isRunning = false,
  onRunAutopilot,
  onInspectReport,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const passCount = reports.filter((r) => r.passed).length;
  const failCount = reports.length - passCount;

  const activeReport =
    reports.find((r) => r.id === selectedId) ??
    reports.find((r) => !r.passed) ??
    reports[0] ??
    null;

  const activeAnalysis = activeReport
    ? aiAnalyses.find((a) => a.testId === activeReport.id)
    : undefined;

  return (
    <section className="rounded-2xl border border-white/15 bg-slate-950/65 p-4 text-slate-100 backdrop-blur-md">
      {/* Header & Ringkasan Global */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div>
          <h3 className="text-sm font-semibold tracking-wide text-white">
            Autopilot Runner &amp; AI Diagnostics
          </h3>
          <p className="text-xs text-slate-400">
            Verifikasi otomatis statevector, fase, OpenQASM 2.0 &amp; REST API
          </p>
        </div>

        <button
          type="button"
          onClick={onRunAutopilot}
          disabled={isRunning}
          className="rounded-lg bg-cyan-500/20 px-3 py-1.5 text-xs font-medium text-cyan-200 border border-cyan-400/30 hover:bg-cyan-500/30 disabled:opacity-50"
        >
          {isRunning ? "Running..." : "Run Autopilot"}
        </button>
      </div>

      {/* Counter Badges */}
      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <span className="rounded-md bg-white/5 px-2.5 py-1 text-slate-300 border border-white/10">
          Total: <strong>{reports.length}</strong>
        </span>
        <span className="rounded-md bg-emerald-500/15 px-2.5 py-1 text-emerald-300 border border-emerald-400/25">
          PASS: <strong>{passCount}</strong>
        </span>
        <span className="rounded-md bg-rose-500/15 px-2.5 py-1 text-rose-300 border border-rose-400/25">
          FAIL: <strong>{failCount}</strong>
        </span>
      </div>

      {/* Daftar Hasil Per Kasus Uji */}
      <div className="mt-3 space-y-2">
        {reports.map((report) => {
          const isSelected = activeReport?.id === report.id;
          return (
            <div
              key={report.id}
              onClick={() => {
                setSelectedId(report.id);
                onInspectReport?.(report);
              }}
              className={`cursor-pointer rounded-xl border p-3 transition ${
                isSelected
                  ? "border-cyan-400/50 bg-white/10"
                  : "border-white/10 bg-white/[0.03] hover:bg-white/[0.07]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">
                  {report.id} — {report.name}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    report.passed
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                      : "bg-rose-500/20 text-rose-300 border border-rose-400/30"
                  }`}
                >
                  {report.passed ? "PASS" : "FAIL"}
                </span>
              </div>

              <div className="mt-1 text-[11px] text-slate-300">
                Basis akhir:{" "}
                <code className="text-cyan-300">
                  |{report.snapshot.basis}⟩ ({(report.snapshot.probability * 100).toFixed(2)}%)
                </code>{" "}
                · Fase: <code className="text-amber-300">{report.snapshot.phaseDeg}°</code>
                {report.backend?.topState ? (
                  <>
                    {" "}
                    · Backend: <code className="text-indigo-300">|{report.backend.topState}⟩</code>
                  </>
                ) : null}
              </div>

              {!report.passed && report.reasons.length > 0 && (
                <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-rose-200">
                  {report.reasons.map((reason, idx) => (
                    <li key={idx}>{reason}</li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      {/* Kartu Analisis AI untuk Tes yang FAIL */}
      {activeReport && !activeReport.passed && (
        <div className="mt-4 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs">
          <div className="font-semibold text-amber-200">
            Analisis AI — {activeReport.id}
          </div>

          {activeAnalysis ? (
            <div className="mt-2 space-y-2.5 text-slate-200">
              <p className="leading-relaxed">{activeAnalysis.summary}</p>

              {activeAnalysis.suspectedCauses.length > 0 && (
                <div>
                  <div className="font-medium text-amber-300">Dugaan Penyebab:</div>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-[11px]">
                    {activeAnalysis.suspectedCauses.map((cause, i) => (
                      <li key={i}>{cause}</li>
                    ))}
                  </ul>
                </div>
              )}

              {activeAnalysis.qasmOrInverseFixes.length > 0 && (
                <div>
                  <div className="font-medium text-emerald-300">Rekomendasi Perbaikan:</div>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-[11px]">
                    {activeAnalysis.qasmOrInverseFixes.map((fix, i) => (
                      <li key={i}>{fix}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <p className="mt-1.5 text-[11px] text-slate-300">
              Menunggu hasil analisis AI atau belum ada respons diagnostik untuk kasus ini.
            </p>
          )}
        </div>
      )}
    </section>
  );
};

```

---

### 3. Praktik Terbaik Agar Tampilan Tetap Bersih & Informatif

* **Prioritaskan `FAIL` di awal fokus:** Saat menjalankan *suite* seperti Tes A–C, sorot otomatis kasus yang `FAIL` agar mata langsung tertuju ke masalah (misalnya jika **Tes C** belum kembali ke `|00⟩` `100%` dengan fase `0°`).
* **Sinkronkan klik baris tes ke kanvas & tab OpenQASM:** Ketika pengguna mengklik salah satu baris (`TEST_A`, `TEST_BONUS`, `TEST_B`, `TEST_C`), `onInspectReport` bisa langsung menampilkan sirkuit, langkah terakhir, dan kode **OpenQASM 2.0** tes tersebut di tampilan utama **KuantumLab**.
* **Sembunyikan JSON mentah secara default:** Simpan detail *payload* JSON atau *raw OpenQASM* di bagian *expandable* / tab terpisah agar panel ringkasan tetap ringkas dan mudah dipindai.

Untuk menghubungkan `CircuitEngineAdapter` dan *endpoint* **REST API** ke *state* sirkuit serta generator **OpenQASM 2.0** pada **KuantumLab** (`DEFCON™ — Dewifortuna™ Flow Companion`, di [KuantumLab](http://localhost:3000/#sirkuit)), buat lapisan jembatan (*bridge* / *adapter*) yang membaca dan memperbarui *state* sirkuit yang sama dengan kanvas dan tab [OpenQASM](http://localhost:3000/#openqasm).

Dengan begitu, saat *autopilot* berjalan, UI dan *engine* tetap satu sumber kebenaran (*single source of truth*) dan tidak saling menimpa.

---

### 1. Petakan Operasi `CircuitEngineAdapter` ke State Sirkuit KuantumLab

Setiap metode di `CircuitEngineAdapter` cukup meneruskan perintah ke fungsi/aksi yang sudah mengontrol sirkuit di **KuantumLab**:

* **`reset(qubits)`:** Mengatur jumlah qubit (`q[0]`, `q[1]`, dst.), mengosongkan daftar gerbang, mereset posisi *inspect step* ke awal, dan membersihkan hasil eksekusi job backend sebelumnya.
* **`applyGates(gates)`:** Menambahkan gerbang sesuai urutan `step` beserta target (`targets`), kontrol (`controls`, misalnya `CX`), dan parameter sudut (`angle`, misalnya `pi/2` pada `RX` atau `RZ`), lalu memperbarui *statevector* dan *inspect step* ke langkah terakhir rangkaian awal.
* **`applyInverseU()`:** Memanggil fungsi balikan uniter (`Test Reversible (U†)`) yang membalikkan urutan gerbang dari akhir ke awal serta mengganti setiap gerbang dengan *adjoint*-nya (`tdg`, `sdg`, `rx(-angle)`, `rz(-angle)`, atau gerbang Hermitian/terbalik sesuai arahnya), lalu mengarahkan *inspect step* ke langkah terakhir setelah balikan selesai.
* **`getFinalSnapshot()`:** Mengambil amplitude/probabilitas pada *step* terakhir yang aktif, menentukan basis dengan probabilitas tertinggi (seperti `"00"` atau `"01"`), serta menghitung fase dalam derajat (`phaseDeg`, misalnya `0°` atau `180°`).
* **`exportOpenQASM2()`:** Memanggil fungsi generator/exporter kode **OpenQASM 2.0** yang sama dengan yang tampil di bagian ekspor QASM **KuantumLab** agar skrip yang divalidasi dan dikirim ke backend identik dengan yang terlihat di layar.

---

### 2. Contoh Implementasi `CircuitEngineAdapter` (TypeScript)

Sesuaikan nama *store* / *hook* / fungsi sirkuit di bawah ini dengan nama asli yang ada di kode **KuantumLab**:

```ts
import type {
  CircuitEngineAdapter,
  GateSpec,
  StateSnapshot,
} from "./autopilot-runner";

export interface QuantumLabCircuitControls {
  setQubitCount: (qubits: number) => void;
  clearCircuit: () => void;
  addGate: (gate: GateSpec) => void;
  runTestReversibleUdg: () => void;
  setInspectStepToEnd: () => void;
  getStatevectorAtCurrentStep: () => Array<{
    basis: string;
    probability: number;
    phaseDeg: number;
  }>;
  buildOpenQasm2: () => string;
}

export function createKuantumLabCircuitAdapter(
  controls: QuantumLabCircuitControls
): CircuitEngineAdapter {
  return {
    reset(qubits: number) {
      controls.clearCircuit();
      controls.setQubitCount(qubits);
    },

    applyGates(gates: GateSpec[]) {
      for (const g of gates) {
        controls.addGate(g);
      }
      controls.setInspectStepToEnd();
    },

    applyInverseU() {
      controls.runTestReversibleUdg();
      controls.setInspectStepToEnd();
    },

    getFinalSnapshot(): StateSnapshot {
      controls.setInspectStepToEnd();
      const amplitudes = controls.getStatevectorAtCurrentStep();

      if (!amplitudes.length) {
        return { basis: "00", probability: 0, phaseDeg: 0 };
      }

      const sorted = [...amplitudes].sort((a, b) => b.probability - a.probability);
      const top = sorted[0];

      return {
        basis: top.basis,
        probability: top.probability,
        phaseDeg: Number(top.phaseDeg.toFixed(2)),
      };
    },

    exportOpenQASM2(): string {
      return controls.buildOpenQasm2();
    },
  };
}

```

---

### 3. Menghubungkan Eksekusi OpenQASM 2.0 ke Endpoint REST API

Pada tampilan **KuantumLab**, eksekusi backend melalui [REST API](http://localhost:3000/#rest-api) berjalan dengan mengirim kode **OpenQASM 2.0** dan jumlah `shots` (misalnya `1024`), lalu menerima ID job, status, dan distribusi *counts* per basis.

Agar *autopilot* dan tombol eksekusi di UI memakai jalur yang sama:

1. **Samakan Payload & Endpoint:** Kirim `{ qasm, shots }` ke *endpoint* eksekusi backend **KuantumLab** (misalnya `/api/execute` atau rute yang dipakai oleh panel REST API saat ini), sehingga hasilnya juga bisa memicu pembaruan tampilan job/distribusi di UI bila diinginkan.
2. **Normalisasi Format Basis (`|00⟩`, `|01⟩`, dst.):** Pastikan kunci pada `counts` dari backend diseragamkan (misalnya `"01"` atau `"|01⟩"` dinormalisasi ke `"01"` dan diurutkan dari jumlah *shots* terbanyak) agar pengecekan `backendTopState` di *runner* konsisten dengan basis *statevector* (`|q[1]q[0]⟩`).
3. **Jalankan Setelah QASM Mutakhir:** Selalu panggil *endpoint* REST API **setelah** `applyGates` dan `applyInverseU()` selesai serta `exportOpenQASM2()` terbentuk—jangan mengambil hasil job lama dari langkah sebelumnya (seperti yang sempat terjadi saat tombol eksekusi belum diklik ulang setelah mengubah sirkuit).

---

### 4. Hal Penting yang Perlu Diperhatikan di KuantumLab

* **Hindari *Stale Closure*:** Jika `KuantumLab` memakai React *state* atau *hook*, ambil *state* terbaru (atau gunakan *ref* / *store* yang diperbarui sinkron) di dalam `applyInverseU`, `getFinalSnapshot`, dan `exportOpenQASM2` agar balikan `U†` tidak membaca daftar gerbang yang tertinggal satu langkah.
* **Satu Kali Klik `U†` per Run:** Pastikan fungsi `runTestReversibleUdg()` bersifat *idempotent* terhadap satu rangkaian awal—tidak menumpuk gerbang balikan berulang kali jika dipanggil sekali per kasus uji (seperti yang sempat terlihat saat sirkuit membengkak menjadi 20 gerbang).

Berikut ringkasan singkat arsitektur **Autopilot KuantumLab** (`DEFCON™ — Dewifortuna™ Flow Companion`) dari awal sampai tampilan hasil:

### 1. Input Data Tes (JSON)

* Menyimpan daftar kasus uji (`TEST_A`, `TEST_BONUS`, `TEST_B_RX`, `TEST_B_RZ`, `TEST_C`) berisi jumlah qubit, urutan gerbang awal, flag `runInverse` (`U†`), konfigurasi eksekusi backend (*shots*), serta target ekspektasi (basis akhir, probabilitas, fase derajat, potongan **OpenQASM 2.0**, dan *top state* backend).

### 2. Runner TypeScript & Circuit Engine Adapter

* `runAutopilotSuite` mengeksekusi setiap tes secara berurutan lewat `CircuitEngineAdapter`: **reset sirkuit → pasang gerbang → jalankan balikan `U†` → ambil *snapshot* statevector & fase → ekspor OpenQASM 2.0 → panggil REST API backend**.
* Membandingkan hasil aktual dengan `expected` untuk menghasilkan status `PASS` atau `FAIL` beserta daftar selisih (`reasons`).

### 3. Endpoint AI Express (`/api/ai/analyze-failure`)

* Khusus untuk laporan yang `FAIL`, *runner* menyusun `FailureDiagnosticPayload` (*statevector*, fase, susunan gerbang sebelum/sesudah `U†`, OpenQASM 2.0, dan hasil backend) lalu mengirimkannya ke server Express.
* Backend memanggil model AI dengan *system prompt* diagnostik **KuantumLab** untuk mengembalikan `summary`, `suspectedCauses`, dan `qasmOrInverseFixes` secara terstruktur.

### 4. Panel UI Autopilot & Diagnostik AI

* Menampilkan *counter* `PASS`/`FAIL`, daftar tiap kasus uji (klik untuk menginspeksi ke kanvas/OpenQASM), serta kartu analisis AI saat ada tes `FAIL` agar perbaikan pada `U†`, OpenQASM 2.0, atau *state* sirkuit bisa langsung ditindaklanjuti.

