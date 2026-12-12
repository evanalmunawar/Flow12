# Changelog

Semua perubahan penting pada proyek ini akan didokumentasikan di file ini.

Format mengikuti [Keep a Changelog](https://keepachangelog.com/), dan proyek ini menggunakan [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Ditambahkan
- Struktur awal proyek (monorepo: `apps/desktop`, `core/daemon`, `docs/`)
- Mesin eksekusi: node dijalankan berurutan, output diteruskan, dicatat ke `logs/flow12d.log`
- Node Shell Command, Baca/Tulis/List File, HTTP Request, Condition, dan Transform
- Trigger jadwal (cron) dan pantau file lewat `flow12d daemon`
- Perintah `new`, `run`, dan `daemon`
- Validasi menolak alur yang berputar
- IPC lokal antara UI dan daemon (Unix socket / named pipe); satu daemon per folder data
- Aplikasi desktop (Tauri + React): kanvas, panel properti, riwayat eksekusi, kontrol daemon
- CI mengunggah installer sebagai artifact

---

> Entri rilis akan ditambahkan secara otomatis setiap kali versi baru di-tag, lewat `.github/workflows/release.yml`.
