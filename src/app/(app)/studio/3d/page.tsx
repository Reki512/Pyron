import Link from 'next/link';
import { notFound } from 'next/navigation';
import { q } from '@/lib/org';
import { one, UUID, type SP } from '@/lib/entity';
import { PageHead } from '@/components/page';
import { BuildingPicker } from '@/components/studio/picker';
import { LazyViewer } from '@/components/studio/lazy';
import { studioData } from '@/lib/studio-data';
import { isSupabase } from '@/lib/config';
export const metadata = { title: '3D model' };
export default async function Page({ searchParams }: { searchParams: Promise<SP> }) { const b = one((await searchParams).budova); if (!UUID.test(b)) return <BuildingPicker base="/studio/3d" title="3D model" sub="Prostorový model vzniká automaticky z půdorysů. Můžete přidat IFC, GLB a další formáty." />; const d = await q(async (tx, c) => { const s = await studioData(tx, c, b); return s && { ...s, w: c.can('plans.write') && !c.clientScope }; }); if (!d) notFound(); return <><PageHead title={d.bl.name} crumbs={[{ href: '/objekty', label: 'Objekty' }, { href: `/objekty/${b}`, label: d.bl.name }, { label: '3D model' }]}><Link className="btn" href={`/studio/pudorys?budova=${b}`}>Upravit půdorysy</Link><Link className="btn" href={`/studio/dvojce?budova=${b}`}>Digitální dvojče</Link></PageHead><LazyViewer building={b} floors={d.floors} models={d.models} refs={{}} write={d.w} direct={isSupabase()} /></>; }
