'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { saveScenarioAction } from '@/lib/actions/sim';
import { toast } from './toaster';

/** Vložený simulátor (orientační prototyp) propojený s databází přes postMessage (stejný původ). */
export function StudioFrame({ building, buildingName, scenario, model, name, canSave }: {
  building: string; buildingName: string; scenario: string | null; model: unknown | null; name: string; canSave: boolean;
}) {
  const ref = useRef<HTMLIFrameElement>(null);
  const router = useRouter();
  const [scenId, setScenId] = useState(scenario);
  useEffect(() => {
    const origin = window.location.origin;
    const onMsg = async (e: MessageEvent) => {
      if (e.origin !== origin || e.source !== ref.current?.contentWindow || !e.data || typeof e.data !== 'object') return;
      const w = ref.current!.contentWindow!;
      if (e.data.type === 'pyron:ready') {
        if (model) w.postMessage({ type: 'pyron:load', model }, origin);
        else w.postMessage({ type: 'pyron:new', name, sub: buildingName }, origin);
      }
      if (e.data.type === 'pyron:save') {
        if (!canSave) { w.postMessage({ type: 'pyron:saved', ok: false, error: 'K ukládání simulací nemáte oprávnění.' }, origin); return; }
        const r = await saveScenarioAction({ building, scenario: scenId, name: String(e.data.name || name).slice(0, 200), model: e.data.model, summary: e.data.summary || {} });
        w.postMessage({ type: 'pyron:saved', ok: r.ok, error: r.ok ? undefined : r.error }, origin);
        if (r.ok) { if (!scenId) { setScenId(r.id); router.replace(`/studio/evakuace?scenar=${r.id}`, { scroll: false }); } toast('Scénář byl uložen.'); }
        else toast(r.error, 'bad');
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [building, buildingName, model, name, scenId, canSave, router]);
  return <iframe ref={ref} src="/legacy/evakuace/index.html" className="studio-frame" title="Evakuační simulátor" />;
}
