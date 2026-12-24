import 'server-only';
import type { Tx } from './db';
import type { OrgCtx } from './org';
import type { PlanData } from './plan';
import type { Floor3 } from '@/components/studio/scene';
import type { Model3 } from '@/components/studio/viewer3d';
import { fileUrl } from './storage';
export async function studioData(tx: Tx, ctx: OrgCtx, b: string) { if (!ctx.can('plans.read')) return null; const bl = (await tx.query('select id, name from buildings where id=$1', [b])).rows[0] as { id: string; name: string } | undefined; if (!bl) return null; const floors = (await tx.query('select f.id, f.name, f.level, coalesce(f.height_m,3) height, p.data from floors f left join floor_plans p on p.floor_id=f.id where f.building_id=$1 order by f.level', [b])).rows.map((f) => ({ ...f, height: Number(f.height), data: (f.data as PlanData) || { v: 1, elements: [] } })) as Floor3[]; const ms = (await tx.query('select m.id, m.name, m.format, m.version, m.transform, a.id aid, a.storage_key, a.file_name, (select count(*)::int from bim_elements e where e.model_id=m.id) bim from models_3d m join attachments a on a.id=m.attachment_id where m.building_id=$1 order by m.name, m.version desc', [b])).rows; const models: Model3[] = await Promise.all(ms.map(async (m) => ({ id: m.id, name: m.name, format: m.format, version: m.version, transform: m.transform, bim: m.bim, url: (await fileUrl({ id: m.aid, storage_key: m.storage_key, file_name: m.file_name })) || '' }))); return { bl, floors, models }; }
