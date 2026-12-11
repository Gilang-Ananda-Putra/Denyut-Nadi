import { createClient } from "@supabase/supabase-js";
import type { DataSource, Reading, SessionRow } from "./types";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const configured = Boolean(url && key);
export const supabase = configured ? createClient(url as string, key as string) : null;
export const deleteEnabled = import.meta.env.VITE_ENABLE_DELETE === "1";

const SESSION_COLS = "id,device_id,client_ref,started_at,ended_at,status,time_synced,last_seq,created_at";
const READING_COLS = "seq,elapsed_ms,measured_at,bpm,finger_present,ir_avg,created_at";
const PAGE = 1000;

function norm(r: Record<string, unknown>): Reading {
  return {
    seq: Number(r.seq),
    elapsed_ms: Number(r.elapsed_ms),
    measured_at: (r.measured_at as string | null) ?? null,
    bpm: Number(r.bpm),
    finger_present: Boolean(r.finger_present),
    ir_avg: r.ir_avg == null ? null : Number(r.ir_avg),
    created_at: r.created_at as string | undefined,
  };
}

function client() {
  if (!supabase) throw new Error("Supabase belum dikonfigurasi (VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY)");
  return supabase;
}

export const liveSource: DataSource = {
  mock: false,
  async listSessions(limit) {
    const { data, error } = await client().from("recording_sessions").select(SESSION_COLS)
      .order("created_at", { ascending: false }).limit(limit);
    if (error) throw new Error(error.message);
    return (data ?? []) as SessionRow[];
  },
  async getSession(id) {
    const { data, error } = await client().from("recording_sessions").select(SESSION_COLS).eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    return (data as SessionRow | null) ?? null;
  },
  async latestSession() {
    const { data, error } = await client().from("recording_sessions").select(SESSION_COLS)
      .order("created_at", { ascending: false }).limit(1);
    if (error) throw new Error(error.message);
    return ((data ?? [])[0] as SessionRow | undefined) ?? null;
  },
  async recentReadings(sessionId, seconds) {
    const { data, error } = await client().from("bpm_readings").select(READING_COLS)
      .eq("session_id", sessionId).order("seq", { ascending: false }).limit(seconds);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => norm(r as Record<string, unknown>)).reverse();
  },
  async allReadings(sessionId, onProgress) {
    const out: Reading[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await client().from("bpm_readings").select(READING_COLS)
        .eq("session_id", sessionId).order("seq", { ascending: true }).range(from, from + PAGE - 1);
      if (error) throw new Error(error.message);
      const rows = data ?? [];
      for (const r of rows) out.push(norm(r as Record<string, unknown>));
      onProgress?.(out.length);
      if (rows.length < PAGE) break;
    }
    return out;
  },
  async deleteSession(id) {
    const { error } = await client().rpc("delete_session", { p_session_id: id });
    if (error) throw new Error(error.message);
  },
};
