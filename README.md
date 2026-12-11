# Denyut Nadi - Dashboard Monitoring (Vercel)

ESP32 + MAX30102 → Wi-Fi → Supabase → **dashboard ini**. Dashboard hanya **memantau** (tidak ada kontrol Start/Stop atau kontrol perangkat; itu dilakukan lewat tombol fisik ESP32 atau aplikasi localhost).

## Fitur
- **Live**: BPM terkini, grafik real-time (30 titik) dan riwayat 2 menit, rata-rata/tertinggi/terendah, status sensor & pengiriman, waktu pembaruan. Polling tiap 3 dtk (tabel belum masuk publikasi realtime).
- **Riwayat**: daftar sesi, waktu mulai/selesai, durasi, statistik BPM, Lihat Detail, Download CSV, Hapus (dinonaktifkan sampai migrasi DB disetujui).
- **Detail**: grafik BPM dan IR rata-rata sepanjang sesi dari data yang tersimpan di Supabase.
- Login Supabase Auth (akun pemilik perangkat); akses data dibatasi RLS.

## Menjalankan
```bash
npm install
cp .env.example .env.local   # isi VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY
npm run dev                  # http://localhost:5173
npm run build                # tsc + vite build -> dist/
```
`?mock=1` pada URL menampilkan DATA CONTOH (dibangkitkan di browser, bukan dari ESP32) untuk melihat tampilan saja.

## Environment variables (Vercel > Settings > Environment Variables)
| Nama | Isi |
|---|---|
| `VITE_SUPABASE_URL` | URL proyek Supabase |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | publishable (anon) key. **Bukan** service-role key |
| `VITE_ENABLE_DELETE` | `0` (default). `1` hanya setelah `docs/USULAN_MIGRASI_D2.sql` disetujui dan diterapkan |

Jangan pernah menaruh service-role key atau device token di frontend.

## Deploy ke Vercel
1. Vercel → Add New Project → impor repo ini (framework Vite terdeteksi; `vercel.json` sudah ada).
2. Isi environment variables di atas, Deploy.
3. Buka URL, login dengan akun pemilik perangkat.

Catatan data: tabel tidak punya kolom nama sesi (nama diambil dari `client_ref`); hanya BPM per detik dan IR rata-rata yang tersimpan, bukan gelombang mentah. Detail audit: `docs/AUDIT_DASHBOARD.md`.
