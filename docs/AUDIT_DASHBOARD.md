# Audit & pengujian dashboard (2026-12-10/11)

## Temuan audit (diperiksa langsung ke Supabase proyek ttrbrqqacpusptnplukb)
- Repo awal hanya berisi README; tidak ada frontend/Vercel sebelumnya.
- Tabel: `recording_sessions` (id, device_id, started_at, ended_at, status, client_ref, time_synced, last_seq, created_at), `bpm_readings` (session_id, seq, elapsed_ms, measured_at, bpm, finger_present, ir_avg, created_at), `devices`.
- Data nyata saat audit: 3 sesi uji (1 dari curl, 2 dari ESP32), 15 baris. Belum ada sesi dari firmware Fase 4.
- Data mentah: firmware hanya menyimpan BPM per detik dan `ir_avg` (rata-rata IR per detik). Gelombang PPG mentah TIDAK tersedia.
- Tidak ada kolom nama sesi: nama ditampilkan dari `client_ref` (firmware Fase 4: `<nama>-<8 hex>`).
- RLS: hanya `authenticated` boleh SELECT data miliknya; `anon` tanpa akses; tidak ada hak DELETE; tabel tidak masuk publikasi realtime.
- Konsekuensi: dashboard memakai login Supabase Auth (akun pemilik), pembaruan dengan polling 3 detik (bukan realtime), tombol Hapus dinonaktifkan, tidak ada tampilan publik.

## Pengujian
Simulasi/lokal (bukan ESP32):
- `tsc --noEmit` dan `vite build`: lulus (JS 400 kB / gzip 115 kB).
- Query diuji lewat SQL dengan peran `authenticated` (klaim JWT pemilik): 3 sesi, 15 baris, 1 perangkat, kolom `token_hash` tidak terbaca; sesi terbaru dan 120 baris terakhir terbaca; pengguna lain: 0 baris; `anon`: permission denied; DELETE oleh `authenticated`: permission denied (sesuai desain).
- Tampilan (Chromium, 1280 px dan 390 px, data contoh `?mock=1` ditandai jelas): Live, Riwayat, Detail, sesi tidak ditemukan, belum dikonfigurasi; tanpa galat konsol; tanpa scroll horizontal.
Belum diuji: login dan query lewat browser ke Supabase sungguhan (sandbox tidak dapat menjangkau supabase.co), tampilan Live dengan data ESP32 sungguhan, deployment Vercel.
