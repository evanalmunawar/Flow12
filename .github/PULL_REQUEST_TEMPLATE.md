## Deskripsi Perubahan

<!-- Jelaskan apa yang diubah dan kenapa -->

## Jenis Perubahan

- [ ] Bug fix
- [ ] Fitur baru
- [ ] Perubahan dokumentasi
- [ ] Refactor (tidak mengubah perilaku)
- [ ] Lainnya:

## Issue Terkait

<!-- Contoh: Closes #12 -->

## Area yang Terdampak

- [ ] `apps/desktop` (UI)
- [ ] `core/daemon` (background process)
- [ ] `docs/`
- [ ] CI/CD (`.github/workflows`)

## Checklist

- [ ] Kode sudah di-test secara lokal (`cargo test` dan/atau `pnpm tauri dev`)
- [ ] Lolos lint (`cargo clippy`)
- [ ] Dokumentasi terkait sudah diperbarui (jika relevan)
- [ ] Perubahan pada `core/daemon` yang menyangkut filesystem/shell-exec sudah mempertimbangkan dampak keamanan (lihat [SECURITY.md](../SECURITY.md))

## Catatan untuk Reviewer

<!-- Hal lain yang perlu diketahui reviewer -->
