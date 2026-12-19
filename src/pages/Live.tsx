import { useMemo } from "react";
import type { DataSource, Reading } from "../lib/types";
import { usePoll } from "../lib/useAsync";
import { computeStats, fmtDuration, fmtTime, isValid, sessionName } from "../lib/stats";
import LineChart, { type Pt } from "../components/LineChart";
import { Badge, Notice, Skeleton, Stat } from "../components/ui";

const WINDOW_S = 120;
const POLL_MS = 3000;
const STALE_S = 90;

const toPts = (rows: Reading[]): Pt[] => rows.map((r) => ({ x: r.seq, y: isValid(r) ? r.bpm : null }));
const clock = (rows: Reading[]) => (x: number) => {
  const r = rows.find((q) => q.seq === x);
  return r?.measured_at ? new Date(r.measured_at).toLocaleTimeString("id-ID") : `#${x}`;
};

export default function Live({ ds }: { ds: DataSource }) {
  const { data, error, loading, at, reload } = usePoll(async () => {
    const s = await ds.latestSession();
    if (!s) return { s: null, rows: [] as Reading[] };
    return { s, rows: await ds.recentReadings(s.id, WINDOW_S) };
  }, POLL_MS, [ds]);

  const view = useMemo(() => {
    if (!data || !data.s) return null;
    const rows = data.rows;
    const last = rows[rows.length - 1];
    const lastValid = [...rows].reverse().find(isValid);
    const st = computeStats(rows);
    const recvAgeS = last?.created_at ? Math.max(0, Math.round((Date.now() - new Date(last.created_at).getTime()) / 1000)) : null;
    return { rows, last, lastValid, st, recvAgeS, s: data.s };
  }, [data, at]);

  if (loading && !data) return <div className="stack"><Skeleton h={140} /><Skeleton h={260} /></div>;
  if (error && !data) return <Notice tone="bad" title="Tidak dapat mengambil data" action={<button className="btn" onClick={() => void reload()}>Coba lagi</button>}>{error}</Notice>;
  if (!data || !data.s || !view) return <Notice title="Belum ada sesi pengukuran">Mulai rekaman dari tombol ESP32 atau aplikasi localhost di laptop. Data muncul di sini setelah batch pertama terkirim.</Notice>;

  const { rows, last, lastValid, st, recvAgeS, s } = view;
  const recording = s.status === "recording";
  const stale = recording && recvAgeS !== null && recvAgeS > STALE_S;
  const bpm = lastValid && rows.indexOf(lastValid) >= rows.length - 15 ? lastValid.bpm : null;
  const beatS = bpm ? Math.max(0.3, 60 / bpm) : 1.2;

  const sensor = !last ? { tone: "info" as const, text: "Belum ada data" }
    : !recording ? { tone: "info" as const, text: "Sesi selesai" }
    : stale ? { tone: "bad" as const, text: "Tidak ada kiriman baru" }
    : last.finger_present ? { tone: "ok" as const, text: "Jari terdeteksi" } : { tone: "warn" as const, text: "Jari tidak terdeteksi" };
  const upload = error ? { tone: "bad" as const, text: "Dashboard terputus dari Supabase" }
    : stale ? { tone: "warn" as const, text: "Menunggu kiriman dari laptop" }
    : recording ? { tone: "ok" as const, text: "Menerima data" } : { tone: "info" as const, text: s.status === "completed" ? "Selesai & lengkap" : "Terputus (interrupted)" };

  const win30 = rows.slice(-30);
  return (
    <div className="stack">
      {error && <Notice tone="warn" title="Koneksi ke Supabase terganggu" action={<button className="btn" onClick={() => void reload()}>Coba lagi</button>}>Menampilkan data terakhir yang berhasil diambil. {error}</Notice>}
      <section className="hero card">
        <div className="hero-bpm">
          <div className="heart" style={{ animationDuration: `${beatS}s`, opacity: bpm ? 1 : 0.35 }} aria-hidden>♥</div>
          <div>
            <div className="stat-label">BPM saat ini</div>
            <div className="bpm-number">{bpm ? bpm.toFixed(0) : "--"}</div>
          </div>
        </div>
        <div className="hero-meta">
          <div className="row"><Badge tone={sensor.tone}>{sensor.text}</Badge><Badge tone={upload.tone}>{upload.text}</Badge></div>
          <div className="muted small">Sesi: <strong>{sessionName(s)}</strong> · perangkat {s.device_id} · {recording ? (stale ? "terputus (tidak ada data baru)" : "sedang merekam") : s.status}</div>
          <div className="muted small">Diperbarui dashboard: {fmtTime(at)} · data terakhir diterima server: {recvAgeS === null ? "-" : `${recvAgeS} dtk lalu`}</div>
        </div>
      </section>

      <section className="grid4">
        <Stat label="Rata-rata (2 mnt)" value={st.avg ? st.avg.toFixed(1) : "--"} unit="BPM" hint={`${st.validCount} dari ${st.total} titik valid`} />
        <Stat label="Tertinggi (2 mnt)" value={st.max ? st.max.toFixed(0) : "--"} unit="BPM" />
        <Stat label="Terendah (2 mnt)" value={st.min ? st.min.toFixed(0) : "--"} unit="BPM" />
        <Stat label="Terkirim ke cloud" value={String(s.last_seq + 1)} unit="baris" hint={`ack_seq ${s.last_seq} · durasi ${fmtDuration(st.durationS)}`} />
      </section>

      <section className="card">
        <h2>BPM real-time <span className="muted small">30 titik terakhir</span></h2>
        <LineChart points={toPts(win30)} unit="BPM" height={200} xFormat={clock(win30)} ariaLabel="Grafik BPM real-time 30 titik terakhir" />
      </section>
      <section className="card">
        <h2>Riwayat BPM 2 menit terakhir</h2>
        <LineChart points={toPts(rows)} unit="BPM" height={240} xFormat={clock(rows)} ariaLabel="Grafik riwayat BPM 2 menit terakhir" />
        <p className="muted small">Titik terputus = jari tidak terdeteksi / BPM belum dihitung. Statistik hanya menghitung titik valid.</p>
      </section>

      <Notice title="Catatan alur data">
        Data dikirim aplikasi laptop ke Supabase per batch (sekitar tiap 1,5 detik) hanya saat merekam, dan dashboard membaca ulang tiap 3 detik, sehingga tampilan tertinggal sekitar 3 sampai 5 detik.
        Dashboard ini hanya memantau: Start/Stop rekaman dilakukan lewat tombol fisik ESP32 atau aplikasi localhost di laptop.
      </Notice>
    </div>
  );
}
