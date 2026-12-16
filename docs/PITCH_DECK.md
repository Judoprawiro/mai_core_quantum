# KuantumLab — Pitch Deck & Dokumentasi Teknis

**Platform Laboratorium Sirkuit Kuantum Full-Stack TypeScript, OpenQASM 2.0, dan Microservice Bridge Qiskit**

---

## Slide 01 / 06 · Masalah & Nilai: Menjembatani Engineer TypeScript ke Komputasi Kuantum Nyata

Sebagian besar developer web sulit memasuki komputasi kuantum karena teori aljabar linear terpisah dari lingkungan eksekusi Python/Qiskit, dan logika klasik bersifat irreversibel.

- Menghubungkan intuisi operator TypeScript (`!bit`, `Math.random`, `if-else`, `&&`) dengan gerbang uniter reversibel (`X`, `H`, `CX`, `CCX`).
- Menghilangkan hambatan setup awal: merancang sirkuit langsung di browser lalu mengekspornya ke OpenQASM 2.0.
- Menyediakan jalur produksi dari prototipe visual hingga eksekusi di Qiskit AerSimulator dan IBM Quantum Runtime.

**Pertanyaan Juri:** *Mengapa tidak langsung memakai Jupyter Notebook dan Qiskit saja?*  
**Jawaban Kunci:** Jupyter tidak memberi inspeksi matriks densitas tereduksi per langkah secara real-time maupun jembatan konseptual langsung bagi developer TypeScript. KuantumLab tetap mengekspor OpenQASM 2.0 yang 100% kompatibel dengan Qiskit.

---

## Slide 02 / 06 · Arsitektur Sistem: Pipeline 3-Lapis

```text
[ Browser React + TypeScript ]
   │  • Visual Circuit Grid + Bloch Sphere SVG + Statevector
   │  • Bidirectional OpenQASM 2.0 Parser & Exporter
   │
   ▼  POST /api/quantum/execute  { qasm, shots, backendProfile }
[ Express Backend (Node.js · server.ts) ]
   ├── Mode 1: Node.js Ideal Simulator (quantum-circuit)
   ├── Mode 2: Simulated Superconducting QPU (Depolarizing + Readout Noise)
   └── Mode 3: HTTP Forwarder ──▶ [ Python FastAPI Bridge (python_bridge/main.py) ]
                                     ├── Qiskit AerSimulator / BasicSimulator (Lokal)
                                     └── IBM Quantum Runtime SamplerV2 (QPU Fisik)
```

**Pertanyaan Juri:** *Bagaimana backend menjaga keamanan dan stabilitas saat menerima OpenQASM bebas?*  
**Jawaban Kunci:** Express melakukan validasi tipe payload, membatasi jumlah shots (1–10.000) dan qubit (1–8 di Node, 1–16 di Python), memvalidasi skema URL bridge (`http`/`https`), serta memakai `AbortController` timeout tanpa `eval` kode.

---

## Slide 03 / 06 · Matematika & Visualisasi: Statevector, Fase, & Bola Bloch Tereduksi

Untuk menangkap fenomena entanglement secara geometris, setiap qubit dihitung dari matriks densitas tereduksi $\rho_k = \text{Tr}_{j \neq k}(|\psi\rangle\langle\psi|)$ pada setiap langkah sirkuit.

- **Superposisi Murni (`H`)**: Vektor Bloch `q[0]` bergerak ke ekuator `|+⟩` dengan purity $\text{Tr}(\rho^2) = 1.00$.
- **Entanglement (`H + CX`)**: Vektor Bloch kedua qubit menyusut ke pusat bola `(0, 0, 0)`, purity turun ke `0.50`, dan entropy naik ke `1.00 ebit`.
- **Roda Fase Kompleks**: Memperlihatkan pembalikan fase `180°` (amplitudo negatif) pada Oracle Grover yang tidak terlihat dari histogram probabilitas biasa.

**Pertanyaan Juri:** *Bagaimana membuktikan visualisasi Bola Bloch tidak sekadar animasi dekoratif?*  
**Jawaban Kunci:** Koordinat `(x, y, z)` dihitung eksak dari elemen off-diagonal dan diagonal matriks densitas tereduksi $\rho_k$ pada statevector langkah aktif. Saat Bell State terbentuk, kedua qubit otomatis terukur memiliki purity `0.50` dan entropy `1.00 ebit`.

---

## Slide 04 / 06 · Algoritma & Reversibilitas

- **Grover's Search (`|11⟩`)**: Oracle `CZ` menandai `|11⟩` dengan fase `180°` di `L2`, lalu Diffuser mengamplifikasinya menjadi `100%` dalam 1 iterasi.
- **Quantum Teleportation (3 Qubit)**: Mentransfer state `ry(pi/3)` dari Alice `q[0]` ke Bob `q[2]` (`P(|1⟩) = 25.0%`) menggunakan prinsip *deferred measurement*.
- **Tombol Uji Reversibel (`U†`) & Toffoli (`CCX`)**: Membalik seluruh sirkuit uniter kembali `100%` ke `|0…0⟩` dan membandingkannya dengan operator klasik `AND` yang menghapus informasi.

**Pertanyaan Juri:** *Mengapa Quantum Teleportation di sini berjalan di OpenQASM 2.0 tanpa pengukuran di tengah sirkuit?*  
**Jawaban Kunci:** Sirkuit memakai *Deferred Measurement Principle*: koreksi bersyarat klasik digantikan gerbang koheren `CX` dan `CZ` sebelum pengukuran akhir. Secara matematis hasilnya identik untuk `q[2]` dan kompatibel dengan seluruh backend OpenQASM 2.0.

---

## Slide 05 / 06 · Skrip Demo 3 Menit untuk Juri & Tech Interview

1. **0:00–0:45 (Bell State)**: Klik `L1` → `L2` dan tunjukkan vektor Bloch menyusut ke pusat saat `CNOT` menciptakan entanglement.
2. **0:45–1:30 (Grover & Teleportation)**: Muat *Grover* (tunjukkan fase `180°` di `L2`) lalu *Teleportation* (verifikasi `q[2] = 25.0% |1⟩`).
3. **1:30–2:15 (Reversibilitas)**: Klik **Uji Reversibel (`U†`)** lalu tunjukkan tabel Toffoli `CCX` vs operator klasik `a && b`.
4. **2:15–3:00 (REST API & Qiskit)**: Bandingkan hasil Mode Ideal, Mode QPU Berderau (error ~3%), dan Microservice Python FastAPI.

**Pertanyaan Juri:** *Bagaimana cara menunjukkan kesiapan hardware fisik saat presentasi offline tanpa antrean cloud?*  
**Jawaban Kunci:** Gunakan target ke-2 (Simulasi QPU Superkonduktor) untuk menunjukkan efek noise nyata pada hasil Bell State, lalu tunjukkan **Cek Status** ke FastAPI Qiskit lokal beserta opsi toggle IBM Quantum Runtime.

---

## Slide 06 / 06 · Skalabilitas & Roadmap

- **Kompleksitas Memori**: Simulasi statevector membutuhkan memori $O(2^n)$; antarmuka membatasi `1–4` qubit (`16` basis) untuk respons `<5ms` di browser.
- **Delegasi Skala Besar**: Sirkuit yang lebih dalam atau eksekusi ribuan shots diteruskan lewat OpenQASM 2.0 ke FastAPI + Qiskit Aer (C++) atau QPU IBM.
- **Roadmap Berikutnya**: Dukungan OpenQASM 3.0 real-time classical feedback, transpilasi topologi qubit fisik (*coupling map*), dan estimasi *gate fidelity*.

**Pertanyaan Juri:** *Apa bottleneck utama jika jumlah qubit dinaikkan menjadi 20 atau 30 qubit?*  
**Jawaban Kunci:** Vektor keadaan kompleks 30 qubit membutuhkan $2^{30} \times 16$ byte (~17 GB RAM) sehingga tidak layak di browser. Karena arsitektur kami memakai kontrak OpenQASM 2.0 via REST API, beban komputasi bisa langsung dipindahkan ke server Qiskit Aer GPU atau QPU fisik tanpa mengubah frontend.
