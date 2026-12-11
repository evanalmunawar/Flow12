# FAQ

**Apakah Flow12 butuh internet?**
Tidak, kecuali workflow yang kamu buat sendiri memang memerlukannya (misal node HTTP Request ke API luar). Flow12 sendiri tidak memerlukan koneksi ke server mana pun untuk berjalan.

**Apakah Flow12 mengirim data saya ke mana pun?**
Tidak. Semua workflow, log, dan data eksekusi tersimpan lokal di perangkatmu. Lihat [file-conventions.md](file-conventions.md) untuk detail lokasi penyimpanan.

**Apa bedanya dengan n8n?**
n8n (dalam mode self-hosted) tetap memerlukan kamu menjalankan server (biasanya via Docker). Flow12 dirancang agar "server"-nya adalah daemon ringan yang jalan langsung di perangkatmu sendiri — tidak perlu setup container/server terpisah.

**Apakah workflow saya bisa dipindah ke komputer lain?**
Bisa. Workflow disimpan sebagai file JSON lokal (lihat [node-reference.md](node-reference.md)), sehingga bisa disalin manual atau (rencana ke depan) diimpor/diekspor lewat UI.

**Apakah akan ada versi cloud/sync antar perangkat?**
Belum ada rencana cloud wajib. Kalaupun ada sinkronisasi antar perangkat di masa depan, itu akan bersifat opsional dan tetap mempertahankan prinsip local-first. Lihat [roadmap.md](roadmap.md).

**Bagaimana dengan keamanan, mengingat ada node yang bisa menjalankan shell command?**
Lihat [SECURITY.md](../SECURITY.md) untuk kebijakan keamanan dan cara melaporkan kerentanan. Secara desain, hanya daemon yang bisa mengeksekusi command — bukan UI — dan semua eksekusi tercatat di log.
