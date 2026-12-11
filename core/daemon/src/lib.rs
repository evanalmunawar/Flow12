//! `flow12d` — daemon background Flow12.
//!
//! Lihat `docs/architecture.md` di root repo untuk gambaran besar
//! bagaimana crate ini (sebagai proses independen) berkomunikasi
//! dengan UI (`apps/desktop`) lewat IPC lokal.

pub mod model;
pub mod storage;
