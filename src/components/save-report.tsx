'use client';
import { ActionForm, Field, Input, Submit } from './form';
import { saveReportAction } from '@/lib/actions/reports';
export function SaveReportForm({ type, params, name }: { type: string; params: Record<string, string>; name: string }) { return <ActionForm action={saveReportAction}><input type="hidden" name="type" value={type} />{Object.entries(params).map(([k, v]) => <input key={k} type="hidden" name={'p_' + k} value={v} />)}<Field label="Název" name="name"><Input name="name" defaultValue={name} /></Field><Submit className="btn">Uložit nastavení</Submit></ActionForm>; }
