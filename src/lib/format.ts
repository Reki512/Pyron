// Server běží v UTC, všechna data se zobrazují v českém čase.
export const TZ = 'Europe/Prague';
export const fmtDate = (d: string | Date | null | undefined) => d ? new Date(d).toLocaleDateString('cs-CZ', { timeZone: TZ, day: 'numeric', month: 'numeric', year: 'numeric' }) : '—';
export const fmtDateTime = (d: string | Date | null | undefined) => d ? new Date(d).toLocaleString('cs-CZ', { timeZone: TZ, day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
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
export const fmtMoney = (n: number | null | undefined) => n == null ? '—' : n.toLocaleString('cs-CZ', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' Kč';
/** Český plurál: plural(3, 'klient', 'klienti', 'klientů') */
export const plural = (n: number, a: string, b: string, c: string) => `${n.toLocaleString('cs-CZ')} ${n === 1 ? a : n >= 2 && n <= 4 ? b : c}`;
export const mmss = (s: number | null | undefined) => s == null ? '—' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
/** datetime-local (český čas) → ISO s posunem; a zpět. */
export function localToIso(v: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v); if (!m) return null;
  const utc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const off = (t: number) => { const p = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(t)); const g = (k: string) => Number(p.find((x) => x.type === k)!.value); return Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute')) - Math.floor(t / 60000) * 60000; };
  return new Date(utc - off(utc - off(utc))).toISOString();
}
export const isoToLocal = (v: string | Date | null | undefined) => v ? new Date(v).toLocaleString('sv-SE', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(' ', 'T') : '';
