// DATA CONTOH (MOCK) - dibangkitkan di browser, BUKAN dari ESP32/Supabase. Hanya aktif dengan ?mock=1.
import type { DataSource, Reading, SessionRow } from "./types";

const T0 = Date.now();
const mk = (id: string, ref: string, startedMsAgo: number, rows: number, status: SessionRow["status"]): SessionRow => ({
  id, device_id: "esp32-01", client_ref: ref, started_at: new Date(Date.now() - startedMsAgo).toISOString(),
  ended_at: status === "recording" ? null : new Date(Date.now() - startedMsAgo + rows * 1000).toISOString(),
  status, time_synced: true, last_seq: rows - 1, created_at: new Date(Date.now() - startedMsAgo).toISOString(),
});

const SESSIONS: SessionRow[] = [
  mk("mock-live", "contoh-sesi-live-0a1b2c3d", 6 * 60_000, 360, "recording"),
  mk("mock-2", "pengujian-02-11223344", 3_600_000, 300, "completed"),
  mk("mock-1", "pengujian-01-55667788", 7_200_000, 180, "completed"),
];

function row(seq: number, sessionStart: number, salt: number): Reading {
  const noFinger = seq % 97 > 92;
  const bpm = noFinger ? 0 : Math.round((72 + salt + 8 * Math.sin(seq / 9) + 3 * Math.sin(seq / 2.3 + salt)) * 10) / 10;
  return {
    seq, elapsed_ms: seq * 1000, measured_at: new Date(sessionStart + seq * 1000).toISOString(), bpm,
    finger_present: !noFinger, ir_avg: noFinger ? 4000 : 80000 + Math.round(1500 * Math.sin(seq / 15)),
    created_at: new Date(sessionStart + seq * 1000).toISOString(),
  };
}

const salt = (id: string) => (id === "mock-2" ? 4 : id === "mock-1" ? -3 : 0);
const start = (s: SessionRow) => new Date(s.started_at).getTime();
const latestSeq = (s: SessionRow) => (s.status === "recording" ? Math.floor((Date.now() - start(s)) / 1000) - 12 : s.last_seq);

export const mockSource: DataSource = {
  mock: true,
  async listSessions() { return SESSIONS.map((s) => ({ ...s })); },
  async getSession(id) { return SESSIONS.find((s) => s.id === id) ?? null; },
  async latestSession() { return { ...SESSIONS[0] }; },
  async recentReadings(id, seconds) {
    const s = SESSIONS.find((x) => x.id === id)!;
    const last = latestSeq(s);
    const out: Reading[] = [];
    for (let q = Math.max(0, last - seconds + 1); q <= last; q++) out.push(row(q, start(s), salt(id)));
    return out;
  },
  async allReadings(id) {
    const s = SESSIONS.find((x) => x.id === id)!;
    const out: Reading[] = [];
    for (let q = 0; q <= latestSeq(s); q++) out.push(row(q, start(s), salt(id)));
    return out;
  },
  async deleteSession() { throw new Error("Mock: hapus tidak tersedia"); },
};
export const MOCK_STARTED = T0;
