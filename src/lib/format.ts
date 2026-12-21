export const fmtDate = (d: string | Date | null | undefined) => d ? new Date(d).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric' }) : '—';
export const fmtDateTime = (d: string | Date | null | undefined) => d ? new Date(d).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
export const fmtNum = (n: number | null | undefined, digits = 0) => n == null ? '—' : n.toLocaleString('cs-CZ', { maximumFractionDigits: digits });
export const fmtBytes = (b: number) => b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(0)} kB` : `${(b / 1048576).toFixed(1).replace('.', ',')} MB`;

export const DOC_CATEGORIES: Record<string, string> = {
  pozarni_dokumentace: 'Požární dokumentace', pbr: 'Požárně bezpečnostní řešení', pozarni_kniha: 'Požární kniha', pozarni_rad: 'Požární řád',
  poplachove_smernice: 'Požární poplachové směrnice', evakuacni_plan: 'Evakuační plán', kontroly: 'Záznamy o kontrolách', revize: 'Revizní zprávy',
  skoleni: 'Záznamy o školení', provozni: 'Provozní dokumentace', certifikat: 'Certifikát', technicky_list: 'Technický list',
  simulace: 'Simulační report', zavady: 'Dokumentace závad', smlouva: 'Smlouva', foto: 'Fotografie', ostatni: 'Ostatní',
};
export const DOC_STATUS: Record<string, { label: string; tone: string }> = {
  koncept: { label: 'Koncept', tone: '' }, rozpracovany: { label: 'Rozpracovaný', tone: 'info' },
  ke_schvaleni: { label: 'Ke schválení', tone: 'warn' }, schvaleny: { label: 'Schválený', tone: 'ok' },
};
export const BUILDING_TYPES = ['Administrativní', 'Bytový dům', 'Rodinný dům', 'Ubytovací', 'Veřejná budova', 'Výrobní', 'Skladový', 'Obchodní', 'Školská', 'Zdravotnická', 'Jiný'];

export function validity(d: string | null) {
  if (!d) return null;
  const days = Math.ceil((new Date(d).getTime() - Date.now()) / 86400000);
  if (days < 0) return { label: `Prošlá (${fmtDate(d)})`, tone: 'bad' };
  if (days <= 30) return { label: `Platí do ${fmtDate(d)}`, tone: 'warn' };
  return { label: `Platí do ${fmtDate(d)}`, tone: 'ok' };
}
