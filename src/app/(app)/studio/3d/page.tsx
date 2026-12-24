import { notFound } from 'next/navigation';
import { q } from '@/lib/org';
import { one, UUID, type SP } from '@/lib/entity';
import { StudioHead } from '@/components/studio/head';
import { BuildingPicker } from '@/components/studio/picker';
import { LazyViewer } from '@/components/studio/lazy';
import { studioData } from '@/lib/studio-data';
import { isSupabase } from '@/lib/config';
export const metadata = { title: '3D model' };
export default async function Page({ searchParams }: { searchParams: Promise<SP> }) { const sp = await searchParams, b = one(sp.budova); if (!UUID.test(b)) return <BuildingPicker choose={!!one(sp.vyber)} base="/studio/3d" title="3D model" sub="Prostorový model vzniká automaticky z půdorysů. Můžete přidat IFC, GLB a další formáty." />; const d = await q(async (tx, c) => { const s = await studioData(tx, c, b); return s && { ...s, w: c.can('plans.write') && !c.clientScope }; }); if (!d) notFound(); return <><StudioHead id={b} active="3d" /><LazyViewer building={b} floors={d.floors} models={d.models} refs={{}} write={d.w} direct={isSupabase()} /></>; }
