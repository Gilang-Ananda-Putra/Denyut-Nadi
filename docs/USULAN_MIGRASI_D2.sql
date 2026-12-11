-- ============================================================================
-- USULAN MIGRASI (D2) - BELUM DITERAPKAN. Jangan dijalankan tanpa persetujuan eksplisit pemilik proyek.
-- Dashboard bekerja TANPA file ini (hanya baca, login pemilik). File ini hanya dibutuhkan untuk:
--   (A) tombol Hapus riwayat, (B) akses publik untuk sesi yang "dipublikasikan".
-- Setelah (A) diterapkan, set VITE_ENABLE_DELETE=1 di Vercel agar tombol Hapus aktif.
-- ============================================================================

-- (A) Hapus sesi: hanya pemilik perangkat. Tanpa memberi hak DELETE langsung ke tabel.
create or replace function public.delete_session(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from recording_sessions s join devices d on d.id = s.device_id
    where s.id = p_session_id and d.owner_id = auth.uid()
  ) then
    raise exception 'sesi tidak ditemukan atau bukan milik Anda' using errcode = '42501';
  end if;
  delete from bpm_readings where session_id = p_session_id;
  delete from recording_sessions where id = p_session_id;
end $$;
revoke all on function public.delete_session(uuid) from public, anon;
grant execute on function public.delete_session(uuid) to authenticated;

-- (B) OPSIONAL - akses publik untuk sesi yang dipublikasikan pemilik (model akses campuran).
-- alter table recording_sessions add column published boolean not null default false;
-- create policy sessions_select_published on recording_sessions for select to anon using (published);
-- create policy readings_select_published on bpm_readings for select to anon
--   using (exists (select 1 from recording_sessions s where s.id = session_id and s.published));
-- grant select on recording_sessions, bpm_readings to anon;
-- (perlu juga cara bagi pemilik untuk mengubah `published`, mis. fungsi set_published(uuid, boolean).)
