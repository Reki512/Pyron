#!/usr/bin/env node
/**
 * PYRON – výpočetní worker pro NIST FDS. Běží na vašem počítači nebo serveru, kde je nainstalované FDS.
 * Sám se ptá aplikace na úlohy (žádné příchozí porty), spustí FDS, průběžně hlásí stav a nahraje výsledky.
 * Potřebuje Node.js 20+. Nemá žádné závislosti. Nastavení je v README.md.
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib'; import { pathToFileURL } from 'node:url';

const MAX = 4_000_000; // horní mez jednoho souboru po kompresi
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const gz = (b) => zlib.gzipSync(b, { level: 6 });

// ---------- Čtení výstupů FDS ----------
/** CSV z FDS: 1. řádek jednotky, 2. řádek názvy, dál hodnoty. */
export function parseCsv(txt, maxRows = 1500) {
  const split = (l) => { const o = []; let c = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(c.trim()); c = ''; } else c += ch; } o.push(c.trim()); return o; };
  const ls = txt.split(/\r?\n/).filter((l) => l.trim()); if (ls.length < 3) return { t: [], cols: {} }; const u = split(ls[0]), n = split(ls[1]); const rows = ls.slice(2).map((l) => l.split(',').map(Number)).filter((r) => r.length === n.length && Number.isFinite(r[0]));
  const st = Math.max(1, Math.ceil(rows.length / maxRows)); const keep = rows.filter((_, i) => i % st === 0 || i === rows.length - 1); const r = (v) => Number.isFinite(v) ? Number(v.toPrecision(6)) : null;
  return { t: keep.map((x) => r(x[0])), cols: Object.fromEntries(n.slice(1).map((k, i) => [k, { u: u[i + 1], v: keep.map((x) => r(x[i + 1])) }])) };
}
/** Binární řezový soubor .sf (Fortran sekvenční zápis). */
export function readSf(buf) {
  let p = 0; const rec = () => { if (p + 4 > buf.length) return null; const n = buf.readInt32LE(p); if (n < 0 || p + 8 + n > buf.length) return null; const b = buf.subarray(p + 4, p + 4 + n); p += n + 8; return b; };
  const quantity = rec()?.toString('latin1').trim(); rec(); const unit = rec()?.toString('latin1').trim(); const e = rec(); if (!e) return null; const ext = Array.from({ length: 6 }, (_, i) => e.readInt32LE(i * 4)); const frames = [];
  for (;;) { const t = rec(), d = rec(); if (!t || !d) break; frames.push({ t: t.readFloatLE(0), d: new Float32Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.length)) }); } return { quantity, unit, ext, frames };
}
const QNAME = { T: /^TEMPERATURE/i, VIS: /VISIBILITY/i, VEL: /VELOCITY|SPEED/i, P: /PRESSURE/i, CO: /CARBON MONOXIDE|VOLUME FRACTION/i };
/** Spojí řezy ze všech dílčích sítí na společnou mřížku a vrátí je po kvantování na 16 bitů. */
export function collectSlices(dir, info) {
  const smv = fs.readFileSync(path.join(dir, 'pyron.smv'), 'latin1').split(/\r?\n/); const list = []; for (let i = 0; i < smv.length; i++) if (/^\s*SLC[FC]/.test(smv[i])) { const mesh = Number(/^\s*SLC[FC]\s+(\d+)/.exec(smv[i])?.[1] || 1); const f = smv[i + 1].trim(); if (fs.existsSync(path.join(dir, f))) list.push({ mesh, f, q: smv[i + 2].trim() }); }
  const g = info.grid, off = (m) => g.split.at[m - 1] || 0; const N = { x: g.nx, y: g.ny, z: g.nz }, O = { x: g.x0, y: g.y0, z: g.z0 }; const groups = new Map();
  for (const s of list) { const h = readSf(fs.readFileSync(path.join(dir, s.f))); if (!h || !h.frames.length) continue; const [i1, i2, j1, j2, k1, k2] = h.ext; const o = { x: g.split.axis === 'x' ? off(s.mesh) : 0, y: g.split.axis === 'y' ? off(s.mesh) : 0, z: 0 }; const axis = i1 === i2 ? 'x' : j1 === j2 ? 'y' : 'z'; const idx = { x: i1, y: j1, z: k1 }[axis] + o[axis]; const at = O[axis] + idx * g.dx;
    const def = info.slices.find((d) => d.axis === axis && Math.abs(d.at - at) < g.dx * 0.51 && QNAME[d.q].test(s.q)); if (!def) continue; if (!groups.has(def.id)) groups.set(def.id, { def, parts: [] }); groups.get(def.id).parts.push({ h, o, r: { x: [i1, i2], y: [j1, j2], z: [k1, k2] } }); }
  const out = []; for (const { def, parts } of groups.values()) { const [U, V] = def.axis === 'z' ? ['x', 'y'] : def.axis === 'y' ? ['x', 'z'] : ['y', 'z']; const nu = N[U] + 1, nv = N[V] + 1; const nf = Math.min(...parts.map((p) => p.h.frames.length)); const times = parts[0].h.frames.slice(0, nf).map((f) => Number(f.t.toFixed(2))); let mn = Infinity, mx = -Infinity; for (const p of parts) for (let f = 0; f < nf; f++) for (const v of p.h.frames[f].d) { if (v < mn) mn = v; if (v > mx) mx = v; }
    const span = mx - mn || 1; const pack = (fs2, ss) => { const cu = Math.ceil(nu / ss), cv = Math.ceil(nv / ss); const T = []; const a = []; for (let f = 0; f < nf; f += fs2) { T.push(times[f]); const full = new Uint16Array(cu * cv); for (const p of parts) { const d = p.h.frames[f].d, [u1, u2] = p.r[U], [v1, v2] = p.r[V], w = u2 - u1 + 1; for (let v = v1; v <= v2; v++) for (let u = u1; u <= u2; u++) { const gu = u + p.o[U], gv = v + p.o[V]; if (gu % ss || gv % ss) continue; full[(gv / ss) * cu + gu / ss] = Math.round((d[(v - v1) * w + (u - u1)] - mn) / span * 65535); } } a.push(Buffer.from(full.buffer)); } return { data: gz(Buffer.concat(a)), meta: { ...def, nu: cu, nv: cv, u0: O[U], v0: O[V], d: g.dx * ss, t: T, min: Number(mn.toPrecision(6)), max: Number(mx.toPrecision(6)), enc: 'u16' } }; };
    let fs2 = 1, ss = 1, r = pack(1, 1); while (r.data.length > MAX && (fs2 < 16 || ss < 4)) { if (fs2 <= ss * 2) fs2 *= 2; else ss *= 2; r = pack(fs2, ss); } if (r.data.length <= MAX) out.push({ name: def.id, ...r }); }
  return out;
}

// ---------- Worker ----------
/** Přepínače --url --token --fds --mpi --cores --dir mají přednost před proměnnými prostředí. */
export function cliEnv(a) { const K = { url: 'PYRON_URL', token: 'PYRON_WORKER_TOKEN', fds: 'FDS_BIN', mpi: 'MPIEXEC', cores: 'PYRON_CORES', dir: 'PYRON_WORKDIR' }; const o = {}; for (let i = 0; i < a.length; i++) { const m = /^--(\w+)(?:=(.*))?$/.exec(a[i]); if (m && K[m[1]]) o[K[m[1]]] = m[2] ?? a[++i] ?? ''; } return o; }
export async function main(env = process.env, { once = false } = {}) {
  const url = (env.PYRON_URL || '').replace(/\/$/, ''), token = env.PYRON_WORKER_TOKEN || ''; if (!/^https?:\/\//.test(url) || token.length < 20) throw new Error('Zadejte --url a --token, nebo nastavte PYRON_URL a PYRON_WORKER_TOKEN (viz README.md).');
  const bin = env.FDS_BIN || 'fds', mpi = env.MPIEXEC || 'mpiexec', cores = Number(env.PYRON_CORES) || Math.max(1, os.cpus().length), base = env.PYRON_WORKDIR || path.join(os.tmpdir(), 'pyron-worker'); const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
  const v = spawnSync(bin, [], { input: '', encoding: 'utf8', timeout: 20000, env }); const engine = /FDS[- ]?([\d.]+[-\w]*)/.exec((v.stdout || '') + (v.stderr || ''))?.[0] || (/Version\s*:?\s*(\S+)/.exec((v.stdout || '') + (v.stderr || '')) || [])[1]; if (v.error) throw new Error(`FDS nelze spustit (${bin}): ${v.error.message}`);
  const eng = engine ? (/^FDS/.test(engine) ? engine : 'FDS ' + engine) : 'FDS'; log(`Worker běží. ${eng}, ${cores} jader, ${url}`);
  const call = async (p, body, headers = {}, tries = 6) => { for (let i = 0; ; i++) { try { const r = await fetch(`${url}/api/worker/${p}`, { method: 'POST', headers: { authorization: `Bearer ${token}`, ...(Buffer.isBuffer(body) ? { 'content-type': 'application/octet-stream' } : { 'content-type': 'application/json' }), ...headers }, body: Buffer.isBuffer(body) ? body : JSON.stringify(body), signal: AbortSignal.timeout(60000) }); const j = await r.json().catch(() => ({})); if (r.ok) return j; const e = new Error(j.error || `HTTP ${r.status}`); e.fatal = r.status < 500 && r.status !== 429; throw e; } catch (e) { if (e.fatal || i >= tries) throw e; await sleep(Math.min(60000, 2000 * 2 ** i)); } } };
  let stop = false, idle = 0; process.once('SIGINT', () => { stop = true; log('Končím po dokončení aktuálního kroku…'); }); process.once('SIGTERM', () => { stop = true; });
  while (!stop) { let job; try { job = (await call('claim', { engine: eng, cores })).job; } catch (e) { log('Chyba spojení:', e.message); if (e.message.includes('token')) throw e; await sleep(30000); continue; } if (!job) { if (once) return; await sleep(Math.min(120, (Number(env.PYRON_POLL_S) || 15) * 1.2 ** Math.min(20, idle++)) * 1000); continue; } idle = 0;
    log('Úloha', job.id); const dir = path.join(base, job.id); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); const t0 = Date.now(); let cpu = 0;
    try { const info = job.params.info, tEnd = job.params.duration, np = Math.max(1, info.grid.split.at.length - 1), th = Math.max(1, Math.floor(Math.min(job.threads, cores) / np)); if (np > cores) throw new Error(`Úloha potřebuje ${np} procesů, počítač má ${cores} jader.`); fs.writeFileSync(path.join(dir, 'pyron.fds'), job.fds_input); const args = ['pyron.fds']; const e2 = { ...env, OMP_NUM_THREADS: String(th) }; delete e2.PYRON_WORKER_TOKEN; const ch = np > 1 ? spawn(mpi, ['-n', String(np), bin, ...args], { cwd: dir, env: e2 }) : spawn(bin, args, { cwd: dir, env: e2 });
      let tail = '', sim = 0, cancel = false, timeout = false, ended = false, err = null; const eat = (b) => { tail = (tail + b.toString('latin1')).slice(-16000); for (const m of tail.matchAll(/Simulation Time:\s*([\d.Ee+-]+)/g)) sim = Number(m[1]) || sim; }; ch.stdout.on('data', eat); ch.stderr.on('data', eat); const done = new Promise((r) => { ch.on('error', (e) => { err = e; ended = true; r(); }); ch.on('close', () => { ended = true; r(); }); });
      while (!ended) { await Promise.race([done, sleep(15000)]); if (ended) break; let c = false; try { c = (await call(`${job.id}/progress`, { progress: Math.min(99, sim / tEnd * 100), time: sim, log: tail }, {}, 1)).cancel; } catch (e) { if (e.fatal) { c = true; } else log('Průběh neodeslán:', e.message); } if (Date.now() - t0 > job.max_minutes * 60000 && !timeout) { timeout = true; c = true; } if (c && !cancel) { cancel = true; log('Zastavuji výpočet'); fs.writeFileSync(path.join(dir, 'pyron.stop'), ''); setTimeout(() => { if (!ended) ch.kill('SIGKILL'); }, 60000).unref(); } }
      cpu = (Date.now() - t0) / 1000 * np * th; if (err) throw err; const outF = path.join(dir, 'pyron.out'); const outT = fs.existsSync(outF) ? fs.readFileSync(outF, 'latin1') : ''; const all = tail + outT.slice(-20000); const okRun = /completed successfully/i.test(all);
      if (okRun || cancel) { const up = async (name, kind, data, meta = {}) => call(`${job.id}/file?name=${encodeURIComponent(name)}&kind=${kind}`, data, { 'x-meta': Buffer.from(JSON.stringify(meta)).toString('base64url') }); const js = (f) => fs.existsSync(path.join(dir, f)) ? gz(JSON.stringify(parseCsv(fs.readFileSync(path.join(dir, f), 'latin1')))) : null; const h = js('pyron_hrr.csv'), d = js('pyron_devc.csv'); if (h) await up('hrr', 'hrr', h); if (d) await up('devc', 'devc', d); if (fs.existsSync(path.join(dir, 'pyron.smv'))) for (const s of collectSlices(dir, info)) { await up(s.name, 'slice', s.data, s.meta); await call(`${job.id}/progress`, { progress: 99, time: sim, log: tail }); } if (outT) await up('pyron.out', 'out', gz(outT.length > 8e6 ? outT.slice(0, 2e6) + '\n…\n' + outT.slice(-6e6) : outT)); }
      const msg = okRun ? null : timeout ? `Výpočet překročil limit ${job.max_minutes} minut. Uložily se výsledky do času ${Math.round(sim)} s.` : cancel ? null : (all.match(/ERROR[^\n]*(\n(?!\s*$)[^\n]+)?/i)?.[0] || `FDS skončilo bez výsledku. ${tail.slice(-400)}`).trim(); await call(`${job.id}/progress`, { progress: okRun ? 100 : Math.min(99, sim / tEnd * 100), time: sim, log: tail }); await call(`${job.id}/finish`, { status: okRun ? 'dokonceno' : cancel && !timeout ? 'zruseno' : 'chyba', error: msg, cpu }); log('Hotovo:', okRun ? 'dokončeno' : msg || 'zrušeno');
    } catch (e) { log('Chyba úlohy:', e.message); try { await call(`${job.id}/finish`, { status: 'chyba', error: e.message, cpu }); } catch (x) { log(x.message); } }
    if (!env.PYRON_KEEP) fs.rmSync(dir, { recursive: true, force: true }); if (once) return; }
}
if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) main({ ...process.env, ...cliEnv(process.argv.slice(2)) }, { once: process.argv.includes('--once') }).catch((e) => { console.error(e.message); process.exit(1); });
