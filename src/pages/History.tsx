import { useEffect, useRef, useState } from "react";
import type { DataSource, SessionRow, Stats } from "../lib/types";
import { computeStats, endTime, fmtDateTime, fmtDuration, sessionName, staleRecording } from "../lib/stats";
import { downloadCsv } from "../lib/csv";
import { deleteEnabled } from "../lib/supabase";
import { Badge, Notice, Skeleton } from "../components/ui";

const LIMIT = 50;
const tone = (s: SessionRow["status"]) => (s === "completed" ? "ok" : s === "recording" ? "info" : "warn");
const label = (s: SessionRow["status"]) => (s === "completed" ? "Selesai" : s === "recording" ? "Merekam" : "Terputus");

export default function History({ ds, isAdmin }: { ds: DataSource; isAdmin: boolean }) {
  const [sessions, setSessions] = useState<SessionRow[] | null>(null);
  const [stats, setStats] = useState<Record<string, Stats | "err">>({});
  const [error, setError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<SessionRow | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const cancelled = useRef(false);

  const load = async () => {
    setError(null);
    try {
      const list = await ds.listSessions(LIMIT);
      setSessions(list);
      // statistik dihitung bertahap per sesi dari bpm_readings (sumber: data yang benar-benar tersimpan)
      for (const s of list) {
        if (cancelled.current) return;
        try {
          const rows = await ds.allReadings(s.id);
          if (cancelled.current) return;
          setStats((p) => ({ ...p, [s.id]: computeStats(rows) }));
        } catch {
          setStats((p) => ({ ...p, [s.id]: "err" }));
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  useEffect(() => { cancelled.current = false; void load(); return () => { cancelled.current = true; }; /* eslint-disable-next-line */ }, [ds]);

  const download = async (s: SessionRow) => {
    setBusyId(s.id); setMsg(null);
    try { downloadCsv(s, await ds.allReadings(s.id), sessionName(s)); }
    catch (e) { setMsg(`Gagal mengunduh: ${e instanceof Error ? e.message : e}`); }
    setBusyId(null);
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setBusyId(toDelete.id);
    try {
      await ds.deleteSession(toDelete.id);
      setSessions((p) => (p ? p.filter((x) => x.id !== toDelete.id) : p));
      setMsg("Sesi dihapus.");
    } catch (e) { setMsg(`Gagal menghapus: ${e instanceof Error ? e.message : e}`); }
    setBusyId(null); setToDelete(null);
  };

  if (error) return <Notice tone="bad" title="Tidak dapat memuat riwayat" action={<button className="btn" onClick={() => void load()}>Coba lagi</button>}>{error}</Notice>;
  if (!sessions) return <div className="stack"><Skeleton h={110} /><Skeleton h={110} /><Skeleton h={110} /></div>;
  if (!sessions.length) return <Notice title="Belum ada riwayat">Belum ada sesi tersimpan di Supabase.</Notice>;

  return (
    <div className="stack">
      {msg && <Notice title={msg} action={<button className="btn" onClick={() => setMsg(null)}>Tutup</button>} />}
      {isAdmin && !deleteEnabled && <Notice title="Tombol Hapus dinonaktifkan">Menghapus sesi membutuhkan perubahan database (hak hapus + fungsi) yang belum disetujui. Lihat docs/USULAN_MIGRASI_D2.sql.</Notice>}
      <div className="hist-list">
        {sessions.map((s) => {
          const st = stats[s.id];
          const ready = st && st !== "err" ? st : null;
          return (
            <article className={`card hist ${staleRecording(s) ? "interrupted" : s.status}`} key={s.id}>
              <header>
                <div>
                  <h3>{sessionName(s)}</h3>
                  <div className="muted small">{s.device_id} · ref <code>{s.client_ref}</code></div>
                </div>
                <Badge tone={staleRecording(s) ? "warn" : tone(s.status)}>{staleRecording(s) ? "Terputus" : label(s.status)}</Badge>
              </header>
              <dl>
                <div><dt>Mulai</dt><dd>{fmtDateTime(s.started_at)}{!s.time_synced && <span className="muted small"> (jam server)</span>}</dd></div>
                <div><dt>Selesai</dt><dd>{ready ? fmtDateTime(endTime(s, ready.durationS)) : st === "err" ? "?" : "…"}</dd></div>
                <div><dt>Durasi</dt><dd>{ready ? fmtDuration(ready.durationS) : st === "err" ? "?" : "…"}</dd></div>
                <div><dt>Rata-rata</dt><dd>{ready ? (ready.avg ? `${ready.avg.toFixed(1)} BPM` : "-") : st === "err" ? "?" : "…"}</dd></div>
                <div><dt>Tertinggi</dt><dd>{ready ? (ready.max ? `${ready.max.toFixed(0)} BPM` : "-") : st === "err" ? "?" : "…"}</dd></div>
                <div><dt>Terendah</dt><dd>{ready ? (ready.min ? `${ready.min.toFixed(0)} BPM` : "-") : st === "err" ? "?" : "…"}</dd></div>
              </dl>
              <footer>
                <a className="btn primary" href={`#/session/${s.id}`}>Lihat Detail</a>
                <button className="btn" disabled={busyId === s.id} onClick={() => void download(s)}>{busyId === s.id ? "Menyiapkan…" : "Download CSV"}</button>
                {isAdmin && <button className="btn danger" disabled={!deleteEnabled || busyId === s.id} title={deleteEnabled ? "Hapus sesi" : "Dinonaktifkan: menunggu persetujuan migrasi DB"} onClick={() => setToDelete(s)}>Hapus</button>}
              </footer>
            </article>
          );
        })}
      </div>
      {toDelete && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="dlg">
          <div className="card modal-card">
            <h2 id="dlg">Hapus sesi ini?</h2>
            <p>Sesi <strong>{sessionName(toDelete)}</strong> ({fmtDateTime(toDelete.started_at)}) beserta seluruh datanya akan dihapus permanen dari Supabase. File CSV di ESP32 tidak terpengaruh.</p>
            <div className="row end">
              <button className="btn" onClick={() => setToDelete(null)}>Batal</button>
              <button className="btn danger solid" onClick={() => void confirmDelete()}>Ya, hapus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
