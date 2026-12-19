import { useEffect, useState } from "react";
import type { DataSource, Reading, SessionRow } from "../lib/types";
import { computeStats, endTime, fmtDateTime, fmtDuration, isValid, sessionName, staleRecording } from "../lib/stats";
import { downloadCsv } from "../lib/csv";
import LineChart, { type Pt } from "../components/LineChart";
import { Badge, Notice, Skeleton, Stat } from "../components/ui";

export default function Detail({ ds, id }: { ds: DataSource; id: string }) {
  const [s, setS] = useState<SessionRow | null | undefined>(undefined);
  const [rows, setRows] = useState<Reading[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  const load = async () => {
    setError(null); setRows(null); setS(undefined); setProgress(0);
    try {
      const sess = await ds.getSession(id);
      setS(sess);
      if (sess) setRows(await ds.allReadings(id, setProgress));
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  };
  useEffect(() => { void load(); /* eslint-disable-next-line */ }, [ds, id]);

  if (error) return <Notice tone="bad" title="Tidak dapat memuat sesi" action={<button className="btn" onClick={() => void load()}>Coba lagi</button>}>{error}</Notice>;
  if (s === null) return <Notice title="Sesi tidak ditemukan" action={<a className="btn" href="#/history">Kembali ke riwayat</a>}>Sesi tidak ada, atau bukan milik akun ini (RLS).</Notice>;
  if (s === undefined || !rows) return <div className="stack"><Skeleton h={90} /><Skeleton h={260} /><p className="muted small">Memuat data… {progress ? `${progress} baris` : ""}</p></div>;

  const st = computeStats(rows);
  const bpm: Pt[] = rows.map((r) => ({ x: r.elapsed_ms / 1000, y: isValid(r) ? r.bpm : null }));
  const ir: Pt[] = rows.map((r) => ({ x: r.elapsed_ms / 1000, y: r.ir_avg }));
  const mmss = (x: number) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, "0")}`;
  const gaps = rows.length ? s.last_seq + 1 - rows.length : 0;

  return (
    <div className="stack">
      <div className="row between wrap">
        <div>
          <a href="#/history" className="muted small">← Riwayat</a>
          <h1>{sessionName(s)}</h1>
          <div className="muted small">{s.device_id} · ref <code>{s.client_ref}</code></div>
        </div>
        <div className="row">
          <Badge tone={s.status === "completed" ? "ok" : s.status === "recording" && !staleRecording(s) ? "info" : "warn"}>{s.status === "completed" ? "Selesai" : s.status === "recording" && !staleRecording(s) ? "Merekam" : "Terputus"}</Badge>
          <button className="btn primary" disabled={!rows.length} onClick={() => downloadCsv(s, rows, sessionName(s))}>Download CSV</button>
        </div>
      </div>
      <section className="grid4">
        <Stat label="Mulai" value={fmtDateTime(s.started_at)} hint={s.time_synced ? "jam ESP32 (NTP)" : "jam server (ESP32 belum sinkron)"} />
        <Stat label="Selesai" value={fmtDateTime(endTime(s, st.durationS))} hint={`durasi ${fmtDuration(st.durationS)}`} />
        <Stat label="Rata-rata" value={st.avg ? st.avg.toFixed(1) : "--"} unit="BPM" hint={`${st.validCount} dari ${st.total} titik valid`} />
        <Stat label="Tertinggi / Terendah" value={st.max ? `${st.max.toFixed(0)} / ${st.min?.toFixed(0)}` : "--"} unit="BPM" />
      </section>
      {gaps > 0 && <Notice tone="warn" title={`${gaps} baris belum lengkap di cloud`}>ack_seq={s.last_seq}, baris tersimpan {rows.length}. Aplikasi laptop mengulang pengiriman otomatis; CSV lengkap tetap ada di ESP32 setelah STOP.</Notice>}
      {!rows.length ? <Notice title="Belum ada data BPM pada sesi ini">Belum ada batch yang terkirim dari laptop.</Notice> : (
        <>
          <section className="card">
            <h2>BPM sepanjang sesi</h2>
            <LineChart points={bpm} unit="BPM" height={280} xFormat={mmss} animate={false} ariaLabel="Grafik BPM sepanjang sesi" />
          </section>
          <section className="card">
            <h2>IR rata-rata per detik <span className="muted small">(bukan gelombang mentah)</span></h2>
            <LineChart points={ir} height={180} color="var(--accent2)" xFormat={mmss} animate={false} ariaLabel="Grafik IR rata-rata per detik" />
            <p className="muted small">Gelombang PPG mentah (100 sampel/detik) tidak dikirim firmware; yang tersimpan hanya BPM hasil proses dan rata-rata IR per detik.</p>
          </section>
        </>
      )}
    </div>
  );
}
