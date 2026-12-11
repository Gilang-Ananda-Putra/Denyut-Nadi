export interface SessionRow {
  id: string;
  device_id: string;
  client_ref: string;
  started_at: string;
  ended_at: string | null;
  status: "recording" | "completed" | "interrupted";
  time_synced: boolean;
  last_seq: number;
  created_at: string;
}

export interface Reading {
  seq: number;
  elapsed_ms: number;
  measured_at: string | null;
  bpm: number;
  finger_present: boolean;
  ir_avg: number | null;
  created_at?: string;
}

export interface Stats {
  avg: number | null;
  max: number | null;
  min: number | null;
  validCount: number;
  total: number;
  durationS: number;
}

export interface DataSource {
  mock: boolean;
  listSessions(limit: number): Promise<SessionRow[]>;
  getSession(id: string): Promise<SessionRow | null>;
  latestSession(): Promise<SessionRow | null>;
  recentReadings(sessionId: string, seconds: number): Promise<Reading[]>;
  allReadings(sessionId: string, onProgress?: (n: number) => void): Promise<Reading[]>;
  deleteSession(id: string): Promise<void>;
}
