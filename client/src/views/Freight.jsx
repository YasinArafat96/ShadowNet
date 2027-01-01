/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  FEATURE 2  ·  THE DECOY SCREEN (shown after the duress password)        ║
   ║  It must look boring. It never says "ShadowNet" or "decoy" on screen.    ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { useEffect } from 'react';
import { api } from '../lib/api.js';
import { useLoad } from '../lib/ui.jsx';

export default function Freight({ onLeave }) {
  const { data } = useLoad('/desk');
  useEffect(() => { const old = document.title; document.title = 'Meridian Freight'; return () => { document.title = old; }; }, []);
  return <div className="freight">
    <header><h1>Meridian Freight Ltd.</h1><button onClick={async () => { await api.post('/auth/logout').catch(() => {}); onLeave(); }}>Log out</button></header>
    <main>
      <p style={{ marginTop: 16 }}>Welcome back. You have no new messages. The canteen menu for this week is on the notice board.</p>
      <h2>Shipments</h2>
      <div className="scroll"><table><thead><tr><th>Reference</th><th>Goods</th><th>From</th><th>To</th><th>Tons</th><th>Status</th></tr></thead><tbody>{data?.shipments.map((s) => <tr key={s.ref}><td>{s.ref}</td><td>{s.goods}</td><td>{s.from}</td><td>{s.to}</td><td>{s.tons}</td><td>{s.state}</td></tr>)}</tbody></table></div>
      <h2>Port weather</h2>
      <div className="scroll"><table><thead><tr><th>Port</th><th>Sky</th><th>High</th><th>Wind</th></tr></thead><tbody>{data?.weather.map((w) => <tr key={w.port}><td>{w.port}</td><td>{w.sky}</td><td>{w.high} °C</td><td>{w.wind} km/h</td></tr>)}</tbody></table></div>
    </main>
  </div>;
}
