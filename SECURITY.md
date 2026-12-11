# Kebijakan Keamanan

## Kenapa Dokumen Ini Penting

Flow12 menjalankan daemon background yang punya akses ke filesystem, dapat menjalankan shell command, dan melakukan HTTP request atas nama pengguna. Karena sifatnya ini, celah keamanan di Flow12 berpotensi berdampak serius (eksekusi kode tidak diinginkan, akses file tidak sah, dsb).

## Melaporkan Kerentanan

**Jangan membuka issue publik untuk kerentanan keamanan.**

Jika kamu menemukan celah keamanan, laporkan secara privat melalui salah satu cara berikut:

1. **GitHub Security Advisory** — gunakan tab "Security" → "Report a vulnerability" di repo ini (disarankan, karena end-to-end privat)
2. Email ke maintainer (lihat kontak di profil GitHub organisasi)

Sertakan sebanyak mungkin detail:
- Deskripsi kerentanan dan dampak potensialnya
- Langkah-langkah reproduksi
- Versi Flow12 dan OS yang digunakan

## Apa yang Bisa Diharapkan

- Konfirmasi laporan diterima dalam beberapa hari kerja
- Update berkala mengenai progres investigasi/perbaikan
- Kredit pada changelog/advisory setelah perbaikan dirilis (kecuali kamu memilih tetap anonim)

## Area yang Perlu Perhatian Ekstra

Beberapa bagian kode yang secara khusus memerlukan review keamanan ketat saat kontribusi:

- Node **Run Shell Command** — eksekusi command sistem
- Node **Read/Write File** — akses filesystem
- Komunikasi IPC antara UI (`apps/desktop`) dan daemon (`core/daemon`)
- Parsing/eksekusi expression JS pada node Transform

Terima kasih sudah membantu menjaga Flow12 aman untuk semua pengguna.
