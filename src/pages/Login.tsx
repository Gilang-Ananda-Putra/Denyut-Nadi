import { useState } from "react";
import { supabase } from "../lib/supabase";
import { Notice } from "../components/ui";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true); setErr(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setErr(error.message);
    setBusy(false);
  };

  return (
    <main className="login">
      <form className="card login-card" onSubmit={submit}>
        <h1>Masuk</h1>
        <p className="muted">Gunakan akun pemilik perangkat. Data hanya dapat dibaca oleh pemiliknya (RLS Supabase).</p>
        <label>Email<input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Kata sandi<input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {err && <Notice tone="bad" title="Gagal masuk">{err}</Notice>}
        <button className="btn primary" disabled={busy}>{busy ? "Memeriksa…" : "Masuk"}</button>
      </form>
    </main>
  );
}
