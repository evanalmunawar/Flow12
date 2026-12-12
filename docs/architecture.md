# Arsitektur Flow12

## Gambaran Besar

> Status: daemon, IPC, dan aplikasi desktop versi pertama sudah ada. Detail yang berbeda dari rancangan awal:
> - IPC hanya punya tiga perintah (`ping`, `run`, `stop`), satu baris JSON per permintaan. UI membaca dan menyimpan file workflow sendiri, dan daemon memuat ulang file tiap 2 detik.
> - Daemon adalah file program aplikasi yang sama, dijalankan dengan argumen `--daemon` (atau `flow12d daemon` untuk development), bukan binary terpisah.
> - Tray icon dan log real-time belum ada.

Flow12 terdiri dari **dua proses terpisah** yang berjalan independen satu sama lain:

```
┌─────────────────────────┐         IPC (local socket)        ┌──────────────────────────┐
│       apps/desktop       │ <────────────────────────────────> │       core/daemon         │
│   (Tauri + React)        │                                     │      (flow12d)            │
│                          │                                     │                            │
│  - Kanvas drag-drop      │                                     │  - Scheduler (cron)        │
│  - Editor node/workflow  │                                     │  - File watcher            │
│  - Viewer log eksekusi   │                                     │  - Execution engine        │
└─────────────────────────┘                                     │  - Semua node action        │
                                                                   └──────────────────────────┘
```

## Kenapa Dipisah Jadi Dua Proses?

Ini keputusan arsitektur paling fundamental di Flow12. Alasannya:

1. **Workflow harus tetap jalan walau UI ditutup.** Kalau logic eksekusi nempel di proses UI, nutup window = semua automasi terhenti. Itu bukan pengalaman "beneran dipakai harian" yang diinginkan.
2. **Robustness.** Daemon sebagai proses independen bisa di-restart sendiri, auto-start saat OS boot, dan tidak crash ikut-ikutan kalau UI bermasalah (atau sebaliknya).
3. **Keamanan & batas tanggung jawab yang jelas.** UI nggak pernah akses filesystem/shell command langsung — semua permintaan itu lewat daemon, yang jadi satu titik kontrol untuk apa yang boleh dieksekusi.

## Komponen

### `core/daemon` (binary: `flow12d`)

Ditulis dalam Rust. Tanggung jawab:

- Menyimpan definisi workflow (dibaca dari file lokal, lihat [file-conventions.md](file-conventions.md))
- Scheduler: menjalankan workflow sesuai trigger (manual, cron, file watch)
- Execution engine: menjalankan setiap node secara berurutan sesuai graph yang didefinisikan
- Menyediakan log setiap eksekusi
- Mendengarkan IPC dari `apps/desktop` untuk perintah seperti "jalankan workflow ini sekarang", "ambil log terbaru", dst.

Daemon ini **tidak membuka port jaringan apa pun**. Komunikasi dengan UI memakai Unix domain socket (Linux/macOS) atau named pipe (Windows) — lokal ke mesin itu sendiri, tidak exposed ke jaringan.

### `apps/desktop` (Tauri + React)

Tanggung jawab:

- Kanvas visual untuk menyusun node jadi workflow (pakai React Flow)
- Mengirim definisi workflow yang disusun user ke daemon (lewat IPC via Tauri command)
- Menampilkan status & log eksekusi dari daemon secara real-time
- Tray icon untuk kontrol cepat (lihat status daemon, buka UI, matikan daemon)

UI ini **tidak pernah mengeksekusi node action secara langsung** — semua eksekusi node (shell command, file I/O, HTTP request) terjadi di sisi daemon.

## Alur Data Workflow

1. User menyusun node di kanvas → tersimpan sebagai file workflow (JSON) lokal
2. Daemon membaca file workflow tersebut, menyiapkan trigger sesuai definisinya
3. Trigger terpenuhi (manual/jadwal/file berubah) → daemon menjalankan node satu per satu sesuai urutan graph
4. Setiap hasil eksekusi dicatat ke log
5. UI (jika sedang dibuka) menampilkan progres & hasil secara real-time lewat IPC

## Node Sebagai Unit Eksekusi

Setiap node punya kontrak input/output yang jelas (lihat [node-reference.md](node-reference.md)). Node Condition memungkinkan percabangan logic tanpa perlu kode manual — ini yang menggantikan kebutuhan "nulis script berulang" yang disebutkan di awal konsep proyek ini.
