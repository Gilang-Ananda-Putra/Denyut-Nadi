import type { Reading, SessionRow } from "./types";

export function toCsv(rows: Reading[]): string {
  const head = "seq,elapsed_ms,measured_at,bpm,finger_present,ir_avg";
  const body = rows.map((r) =>
    [r.seq, r.elapsed_ms, r.measured_at ?? "", r.bpm, r.finger_present ? 1 : 0, r.ir_avg ?? ""].join(","),
  );
  return [head, ...body].join("\n") + "\n";
}

export function downloadCsv(s: SessionRow, rows: Reading[], name: string) {
  const blob = new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  const safe = name.replace(/[^a-z0-9-_]+/gi, "_").slice(0, 40) || "sesi";
  a.download = `denyut-nadi_${safe}_${s.id.slice(0, 8)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
