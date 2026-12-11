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
│   ├── main.rs         ← entry point daemon
│   ├── scheduler/      ← logic cron & file watch
│   ├── executor/       ← execution engine, implementasi tiap node
│   ├── ipc/            ← server IPC untuk komunikasi dengan UI
│   └── storage/        ← baca/tulis workflow & log ke disk
└── README.md           ← file ini
```

## Menjalankan untuk Development

```bash
cargo run
```

## Test

```bash
cargo test --all-features
```

## Catatan Keamanan

Daemon ini punya akses penuh ke filesystem dan dapat menjalankan shell command atas nama user. Perubahan di sini **selalu** melalui review lebih ketat — lihat [SECURITY.md](../../SECURITY.md).
