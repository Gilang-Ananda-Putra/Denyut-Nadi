import type { Reading, SessionRow, Stats } from "./types";

/** BPM valid = jari terdeteksi dan bpm > 0 (bpm 0 berarti belum ada hasil / tanpa jari). */
export function isValid(r: Reading): boolean {
  return r.finger_present && r.bpm > 0;
}

export function computeStats(rows: Reading[]): Stats {
  let sum = 0, n = 0, max = -Infinity, min = Infinity, lastMs = 0;
  for (const r of rows) {
    if (r.elapsed_ms > lastMs) lastMs = r.elapsed_ms;
    if (!isValid(r)) continue;
    sum += r.bpm; n++;
    if (r.bpm > max) max = r.bpm;
    if (r.bpm < min) min = r.bpm;
  }
  return {
    avg: n ? sum / n : null,
    max: n ? max : null,
    min: n ? min : null,
    validCount: n,
    total: rows.length,
    durationS: rows.length ? Math.round(lastMs / 1000) + 1 : 0,
  };
}

/** Nama sesi: client_ref tanpa akhiran acak "-xxxxxxxx" (firmware Fase 4). Sesi uji lama tampil apa adanya. */
export function sessionName(s: SessionRow): string {
  const m = s.client_ref.match(/^(.*)-[0-9a-f]{8}$/);
  return (m ? m[1] : s.client_ref).replace(/-/g, " ").trim() || s.client_ref;
}

export function fmtDuration(sec: number): string {
  if (!sec) return "0 dtk";
  const m = Math.floor(sec / 60), s = sec % 60;
  return m ? `${m} mnt ${s} dtk` : `${s} dtk`;
}

export function fmtDateTime(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "medium" });
}

export function fmtTime(d: Date | null): string {
  return d ? d.toLocaleTimeString("id-ID") : "-";
}

export function endTime(s: SessionRow, durationS: number): string | null {
  // ended_at di server = saat request stop DITERIMA (bisa tertunda bila Wi-Fi putus); waktu selesai nyata = mulai + durasi data.
  if (!durationS) return null;
  return new Date(new Date(s.started_at).getTime() + durationS * 1000).toISOString();
}

/** Sesi berstatus 'recording' tetapi tidak ada data baru > STALE_S detik (aplikasi PC ditutup tanpa STOP).
 *  Perkiraan data terakhir = started_at + (last_seq+1) detik (1 sampel/detik). Hanya tampilan; tidak mengubah DB. */
export const STALE_RECORDING_S = 90;
export function staleRecording(s: { status: string; started_at: string; last_seq: number }, nowMs = Date.now()): boolean {
  if (s.status !== "recording") return false;
  const lastMs = new Date(s.started_at).getTime() + (Math.max(s.last_seq, -1) + 1) * 1000;
  return nowMs - lastMs > STALE_RECORDING_S * 1000;
}
