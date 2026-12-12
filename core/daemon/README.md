# core/daemon

Daemon background Flow12 (binary: `flow12d`) — ditulis dalam **Rust**.

## Tanggung Jawab

- Menyimpan & membaca definisi workflow lokal
- Scheduler (menjalankan workflow sesuai trigger: manual, cron, file watch)
- Execution engine — menjalankan setiap node sesuai urutan graph workflow
- Mencatat log setiap eksekusi
- Melayani IPC dari `apps/desktop` (Unix socket / named pipe — lokal, tidak membuka port jaringan)

Lihat [docs/architecture.md](../../docs/architecture.md) untuk penjelasan arsitektur lengkap, dan [docs/node-reference.md](../../docs/node-reference.md) untuk daftar node yang diimplementasikan daemon ini.

## Struktur

```
core/daemon/
├── src/
│   ├── main.rs         ← entry point & perintah CLI
│   ├── model.rs        ← model data & validasi workflow
│   ├── storage.rs      ← baca/tulis workflow
│   ├── executor.rs     ← execution engine
│   ├── nodes.rs        ← node Shell & File
│   ├── http.rs         ← node HTTP Request
│   ├── script.rs       ← node Condition & Transform
│   ├── scheduler.rs    ← pemicu cron & pantau file
│   ├── daemon.rs       ← loop daemon & penjawab IPC
│   ├── ipc.rs          ← socket lokal ke UI
│   └── run_log.rs      ← log eksekusi
├── tests/              ← test node & scheduler
└── README.md           ← file ini
```

## Menjalankan untuk Development

```bash
cargo run                  # daftar workflow
cargo run -- new "Coba"    # buat workflow kosong
cargo run -- run <id>      # jalankan sekali
cargo run -- daemon        # jadwal & pantau file
```

## Test

```bash
cargo test --all-features
```

## Catatan Keamanan

Daemon ini punya akses penuh ke filesystem dan dapat menjalankan shell command atas nama user. Perubahan di sini **selalu** melalui review lebih ketat — lihat [SECURITY.md](../../SECURITY.md).
