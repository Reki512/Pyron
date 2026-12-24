import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import { q } from '@/lib/org';
import { PageHead, Empty } from '@/components/page';
import { PrintButton } from '@/components/print';
import { loadOptions, one, UUID, type SP } from '@/lib/entity';
export const metadata = { title: 'QR štítky' };
export default async function Page({ searchParams }: { searchParams: Promise<SP> }) { const sp = await searchParams; const ids = one(sp.ids).split(',').filter((x) => UUID.test(x)), b = UUID.test(one(sp.budova)) ? one(sp.budova) : null; const h = await headers(), host = h.get('x-forwarded-host') || h.get('host') || '', origin = `${/^(localhost|127\.)/.test(host) ? 'http' : 'https'}://${host}`;
  const d = await q(async (tx, c) => c.can('assets.read') ? { a: ids.length || b ? (await tx.query(`select a.code, a.name, a.qr_token, b.name b, c.name cat from assets a join buildings b on b.id=a.building_id join asset_categories c on c.id=a.category_id where a.organization_id=$1 and (a.id=any($2::uuid[]) or a.building_id=$3) and a.status<>'vyrazeno' order by a.code limit 600`, [c.org.id, ids, b])).rows : [], opt: await loadOptions(tx, c.org.id, ['building']), org: c.org.name } : null); if (!d) notFound();
  const qr = await Promise.all(d.a.map((a) => QRCode.toString(`${origin}/q/${a.qr_token}`, { type: 'svg', margin: 0 })));
  return <><PageHead title="QR štítky" sub="Tisk na A4, 3 štítky na řádek" crumbs={[{ href: '/zarizeni', label: 'Zařízení' }, { label: 'QR štítky' }]}>{d.a.length > 0 && <PrintButton />}</PageHead><form className="filters noprint"><select className="input" name="budova" defaultValue={b || ''} aria-label="Budova"><option value="">— vyberte budovu —</option>{d.opt.building?.map((o) => <option key={o.id} value={o.id}>{o.l}</option>)}</select><button className="btn sm">Zobrazit štítky</button></form>
    {d.a.length ? <div className="labels">{d.a.map((a, i) => <div key={a.code} className="qrlabel"><span dangerouslySetInnerHTML={{ __html: qr[i] }} /><span><b>{a.code}</b><br />{a.name}<br /><small>{a.cat} · {a.b}</small></span></div>)}</div> : <section className="card"><Empty title="Vyberte budovu">Štítky lze vytisknout pro celou budovu, nebo jen pro zařízení vybraná v seznamu.</Empty></section>}</>; }
