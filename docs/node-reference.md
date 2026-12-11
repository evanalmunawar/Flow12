# Referensi Node

Daftar node bawaan Flow12 beserta kegunaannya. Dokumen ini akan terus bertambah seiring node baru ditambahkan.

## Trigger Node

Node yang memulai eksekusi sebuah workflow. Setiap workflow harus diawali dengan tepat satu trigger node.

| Node | Deskripsi |
|---|---|
| **Manual** | Workflow hanya berjalan ketika user menekan tombol "Run" di UI |
| **Schedule** | Workflow berjalan otomatis sesuai jadwal cron (misal: setiap hari jam 7 pagi) |
| **File Watch** | Workflow berjalan ketika ada perubahan (file baru/diubah/dihapus) di folder yang dipantau |

## Action Node

| Node | Deskripsi | Input | Output |
|---|---|---|---|
| **HTTP Request** | Mengirim request HTTP (GET/POST/dst) ke URL tertentu | URL, method, header, body | Response body, status code |
| **Run Shell Command** | Menjalankan perintah shell/command system | Command, argumen, working directory | stdout, stderr, exit code |
| **Read File** | Membaca isi file dari path tertentu | Path file | Isi file |
| **Write File** | Menulis/menimpa isi file ke path tertentu | Path file, konten | Status sukses/gagal |
| **List Files** | Mendapatkan daftar file dalam sebuah folder (opsional filter pola nama) | Path folder, pola filter | Daftar path file |

## Logic Node

| Node | Deskripsi |
|---|---|
| **Condition** | Mengevaluasi kondisi (if/else) berdasarkan output node sebelumnya, menentukan cabang mana yang dijalankan selanjutnya |
| **Transform** | Mengolah data memakai expression JavaScript kecil (misal: mengubah format JSON hasil HTTP Request) |

## Contoh Alur: Kompres Foto Otomatis

Contoh workflow nyata yang menggabungkan beberapa node di atas:

```
[Schedule: tiap hari jam 10 malam]
        │
        ▼
[List Files: folder ~/Downloads/foto-masuk]
        │
        ▼
[Condition: apakah ada file .zip?]
   ├─ Ya ──> [Run Shell Command: ekstrak .zip] ──┐
   └─ Tidak ────────────────────────────────────┤
                                                   ▼
                                    [Run Shell Command: compress foto]
                                                   │
                                                   ▼
                                    [Write File: pindahkan ke folder arsip]
```

## Menambah Node Baru

Kalau kamu mau berkontribusi menambah node baru:

1. Tentukan kategori node (Trigger / Action / Logic)
2. Definisikan kontrak input/output-nya dengan jelas
3. Implementasikan logic eksekusi di `core/daemon`
4. Tambahkan representasi visualnya di `apps/desktop` (React Flow node component)
5. Dokumentasikan di tabel yang sesuai pada file ini

Diskusikan dulu lewat issue sebelum mengerjakan node baru yang cukup kompleks, supaya desain kontraknya bisa direview lebih dulu.
