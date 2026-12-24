'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Upload, Play, RefreshCw, Save } from 'lucide-react';
import { SIM_MARKUP } from './sim-markup';
import { saveScenarioAction } from '@/lib/actions/sim';
import { toast } from './toaster';

type SimApi = {
  adopt: (m: unknown) => void; newModel: (name: string, sub: string) => void; serialize: () => Record<string, unknown>;
  summary: () => Record<string, number | null>; result: () => unknown; name: () => string; run: () => void; importFile: () => void; destroy: () => void;
};
declare global { interface Window { __pyronSim?: SimApi; PyronThree?: unknown } }

function loadScript(src: string, id: string) {
  return new Promise<void>((res, rej) => {
    document.getElementById(id)?.remove();
    const s = document.createElement('script');
    s.src = src; s.id = id; s.async = false;
    s.onload = () => res(); s.onerror = () => rej(new Error('Nepodařilo se načíst ' + src));
    document.body.appendChild(s);
  });
}

/**
 * Evakuační simulátor vložený přímo do stránky (bez iframe). Styly jsou omezené na .pyron-sim
 * a přebírají barvy design systému; skript se při odchodu ze stránky uklidí.
 */
export function NativeSim({ building, buildingName, scenario, model, plan, name, canSave }: {
  building: string; buildingName: string; scenario: string | null; model: unknown | null; plan?: { model: unknown; notes: string[] } | null; name: string; canSave: boolean;
}) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const scen = useRef(scenario);
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        // Styly a HTML simulátoru se vkládají mimo správu Reactu (React je při překreslení nepřepíše)
        if (!document.getElementById('pyron-sim-css')) {
          const l = document.createElement('link'); l.id = 'pyron-sim-css'; l.rel = 'stylesheet'; l.href = '/sim/sim.css?v=13';
          await new Promise<void>((res) => { l.onload = () => res(); l.onerror = () => res(); document.head.appendChild(l); });
        }
        if (!alive || !rootRef.current) return;
        rootRef.current.innerHTML = SIM_MARKUP;
        if (!window.PyronThree) await loadScript('/legacy/evakuace/assets/vendor/three-bundle.min.js', 'pyron-three');
        await loadScript('/sim/sim.js?v=13', 'pyron-sim-js');
        if (!alive || !window.__pyronSim) return;
        if (model) window.__pyronSim.adopt(model); else if (plan) { window.__pyronSim.adopt(structuredClone(plan.model)); toast('Model je převzatý z půdorysů budovy.'); } else window.__pyronSim.newModel(name, buildingName);
        setReady(true);
      } catch (e) { toast((e as Error).message, 'bad'); }
    })();
    return () => { alive = false; window.__pyronSim?.destroy(); delete window.__pyronSim; document.getElementById('pyron-sim-js')?.remove(); };
    // Simulátor se inicializuje jen jednou pro danou stránku
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function save() {
    const api = window.__pyronSim;
    if (!api) return;
    setSaving(true);
    const r = await saveScenarioAction({ building, scenario: scen.current, name: String(api.name() || name).slice(0, 200), model: api.serialize(), summary: api.summary(), result: api.result() });
    setSaving(false);
    if (r.ok) {
      toast('Scénář byl uložen.');
      if (!scen.current) { scen.current = r.id; router.replace(`/studio/evakuace?scenar=${r.id}`, { scroll: false }); }
    } else toast(r.error, 'bad');
  }

  return (
    <>
      <div className="row" style={{ marginBottom: 12 }}>
        <details className="dd grow"><summary className="small muted" style={{ cursor: 'pointer' }}>Orientační výpočet, nenahrazuje odborné posouzení. Jak se počítá?</summary><div className="notice warn small" style={{ marginTop: 8 }}>Lidé se pohybují po mřížce 0,25 m, každé patro se počítá zvlášť. Výsledky nejsou ověřené proti validačním případům.{plan && !model && plan.notes.length > 0 && <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{plan.notes.map((n) => <li key={n}>{n}</li>)}</ul>}</div></details>
        {plan && model != null && <button className="btn" disabled={!ready} onClick={() => { if (window.confirm('Načíst geometrii znovu z půdorysů? Neuložené změny scénáře se ztratí.')) window.__pyronSim?.adopt(structuredClone(plan.model)); }}><RefreshCw size={16} />Načíst půdorysy</button>}
        <button className="btn" onClick={() => window.__pyronSim?.importFile()} disabled={!ready}><Upload size={16} />Importovat 3D model</button>
        {canSave && <button className="btn" onClick={save} disabled={!ready || saving}><Save size={16} />{saving ? 'Ukládám…' : 'Uložit scénář'}</button>}
        <button className="btn primary" onClick={() => window.__pyronSim?.run()} disabled={!ready}><Play size={16} />Spustit simulaci</button>
      </div>
      <div className="pyron-sim-wrap"><div ref={rootRef} className="pyron-sim" data-step="edit" data-mod="sim" aria-busy={!ready}>{null}</div></div>
    </>
  );
}
