import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { configured, liveSource, supabase } from "./lib/supabase";
import { mockSource } from "./lib/mock";
import Live from "./pages/Live";
import History from "./pages/History";
import Detail from "./pages/Detail";
import Login from "./pages/Login";
import { Badge, Notice } from "./components/ui";

function useHash() {
  const [h, setH] = useState(location.hash || "#/");
  useEffect(() => {
    const f = () => setH(location.hash || "#/");
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  return h;
}

export default function App() {
  const hash = useHash();
  const mock = useMemo(() => new URLSearchParams(location.search).has("mock"), []);
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(mock || !configured);

  useEffect(() => {
    if (mock || !supabase) return;
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, [mock]);

  const ds = mock ? mockSource : liveSource;
  const route = hash.replace(/^#/, "") || "/";
  const detailId = route.startsWith("/session/") ? decodeURIComponent(route.slice(9)) : null;

  let body;
  if (!mock && !configured) {
    body = <Notice tone="bad" title="Supabase belum dikonfigurasi">Atur VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY (lihat .env.example), lalu build ulang. Untuk melihat tampilan saja tanpa data nyata, tambahkan <code>?mock=1</code> pada URL (data contoh, bukan dari ESP32).</Notice>;
  } else if (!ready) {
    body = <p className="muted">Memeriksa sesi login…</p>;
  } else if (!mock && !session) {
    body = <Login />;
  } else if (detailId) {
    body = <Detail ds={ds} id={detailId} />;
  } else if (route.startsWith("/history")) {
    body = <History ds={ds} isAdmin={mock || session?.user.email === "kelompok2@gmail.com"} />;
  } else {
    body = <Live ds={ds} />;
  }

  const title = detailId ? "Detail Rekaman" : route.startsWith("/history") ? "Riwayat" : "HeartRate";

  return (
    <div className="shell">
      <aside className="side" aria-label="Navigasi utama">
        <a className="brand" href="#/"><span className="logo">♥</span><span>HeartRate</span></a>
        <nav>
          <a href="#/" className={route === "/" ? "on" : ""}>Dashboard</a>
          <a href="#/history" className={route.startsWith("/history") || detailId ? "on" : ""}>Riwayat</a>
        </nav>
      </aside>
      <div className="content">
        <header className="topbar">
          <h1>{title}</h1>
          <div className="row">
            {mock && <Badge tone="warn">DATA CONTOH (MOCK)</Badge>}
            {!mock && session && <button className="btn small" onClick={() => void supabase?.auth.signOut()}>Keluar</button>}
          </div>
        </header>
        {mock && <div className="mockbar">Mode data contoh: grafik dibangkitkan di browser, BUKAN dari ESP32 atau Supabase.</div>}
        <main className="page">{body}</main>
      </div>
    </div>
  );
}
