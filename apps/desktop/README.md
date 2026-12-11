# apps/desktop

Aplikasi UI Flow12 — dibangun dengan **Tauri + React**.

## Tanggung Jawab

- Kanvas drag-and-drop untuk menyusun workflow (pakai [React Flow](https://reactflow.dev/))
- Mengirim definisi workflow ke `core/daemon` lewat IPC (Tauri command)
- Menampilkan log & status eksekusi secara real-time
- Tray icon untuk kontrol cepat

UI ini **tidak pernah mengeksekusi node action secara langsung** (tidak akses filesystem/shell command sendiri). Semua eksekusi diteruskan ke daemon. Lihat [docs/architecture.md](../../docs/architecture.md) untuk penjelasan lengkap.

## Struktur

```
apps/desktop/
├── src/              ← Source React (komponen kanvas, node UI, viewer log)
├── src-tauri/        ← Rust shell Tauri (command bridge ke daemon, konfigurasi native)
└── README.md         ← file ini
```

## Menjalankan dalam Mode Development

Lihat panduan lengkap di [CONTRIBUTING.md](../../CONTRIBUTING.md).

```bash
pnpm install
pnpm tauri dev
```

## Build Production

```bash
pnpm tauri build
```

Hasil build akan ada di `src-tauri/target/release/bundle/`.
