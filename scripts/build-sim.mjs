// Sestaví "nativní" verzi evakuačního simulátoru pro vložení přímo do stránky PYRONu (bez iframe).
// Zdroj: public/legacy/evakuace (samostatná verze zůstává beze změny).
// Výstup: public/sim/sim.css (styly omezené na .pyron-sim, barvy z design systému),
//         public/sim/sim.js (skript vázaný na kořen .pyron-sim, s úklidem při odchodu ze stránky),
//         src/components/sim-markup.ts (HTML simulátoru bez vlastní hlavičky).
// Spuštění: node scripts/build-sim.mjs
import fs from 'node:fs';
import postcss from 'postcss';

const SRC = 'public/legacy/evakuace';
// Třídy, které se jmenují stejně jako v design systému PYRONu: v simulátoru se přejmenují (izolace stylů)
const CLASH = ['btn', 'row', 'card', 'chart', 'empty', 'kv', 'bars'];
const CLASH_RE = new RegExp(`\\.(${CLASH.join('|')})(?![\\w-])`, 'g');
const renameTokens = (v) => v.split(/(\s+)/).map((t) => (CLASH.includes(t) ? 'ps-' + t : t)).join('');
// class="…", class='…' a class=\"…\" (v řetězcích JS)
const renameClasses = (str) => str
  .replace(/(class=\\?")([^"\\]*)/g, (_, a, v) => a + renameTokens(v))
  .replace(/(class=')([^']*)/g, (_, a, v) => a + renameTokens(v))
  .replace(/className='([^']*)'/g, (_, v) => `className='${renameTokens(v)}'`);
const ROOT = '.pyron-sim';

// ---------- CSS ----------
const OWN_VARS = new Set(['--bg', '--line', '--ink', '--muted', '--dim', '--bg2', '--panel', '--panel2', '--panel3', '--line2', '--teal', '--teal2', '--blue']);
const css = postcss.parse(fs.readFileSync(`${SRC}/css/pyron.css`, 'utf8'));
css.walkRules((rule) => {
  if (rule.parent?.type === 'atrule' && /keyframes/.test(rule.parent.name)) return;
  rule.selectors = rule.selectors.map((s) => {
    s = s.trim();
    if (s === ':root' || s === 'html' || s === 'body') return ROOT;
    if (/^(html|body)(?=[[.:])/.test(s)) return s.replace(/^(html|body)/, ROOT);
    if (/^(html|body)\s/.test(s)) return s.replace(/^(html|body)/, ROOT);
    return `${ROOT} ${s}`;
  }).map((s) => s.replace(CLASH_RE, '.ps-$1'));
  // Barvy rozhraní přebírá z design systému PYRON (světlý i tmavý režim)
  if (rule.selector === ROOT) rule.walkDecls((d) => { if (OWN_VARS.has(d.prop)) d.remove(); });
});
css.walkAtRules('font-face', (a) => a.remove());
// Rozvržení podle šířky plochy simulátoru (ne celého okna): media → container query
css.walkAtRules('media', (a) => { if (/max-width|min-width/.test(a.params)) { a.name = 'container'; a.raws.afterName = ' '; a.params = 'pyronsim ' + a.params.trim(); } });
const theme = `
/* ===== Napojení na design systém PYRON ===== */
${ROOT}{--bg2:var(--surface);--panel:var(--surface);--panel2:var(--surface-2);--panel3:var(--surface-3);--line2:var(--line-2);--teal:var(--accent);--teal2:var(--accent-hover);--blue:var(--accent);
  height:calc(100dvh - var(--topbar) - 150px);min-height:620px;min-width:0;overflow:hidden;padding:0;background:transparent;color:var(--ink);font-family:var(--font);position:relative}
${ROOT} .top{display:none}
${ROOT} #mods{display:none}
${ROOT} .hud{background:var(--surface);border-color:var(--line);box-shadow:var(--shadow)}
${ROOT} .hud:before,${ROOT} .hud:after{display:none}
${ROOT} .ps-btn{background:var(--surface-3);color:var(--ink);border-color:transparent}
${ROOT} .ps-btn.pri{background:var(--accent);color:#fff}
${ROOT} input,${ROOT} select,${ROOT} textarea{background:var(--surface-2);color:var(--ink);border-color:var(--line)}
${ROOT} .tag,${ROOT} .legend,${ROOT} .hint{background:color-mix(in srgb,var(--surface) 86%,transparent);color:var(--ink-2)}
${ROOT} .seg,${ROOT} .steps nav{background:var(--surface-3)}
${ROOT} .seg button.on,${ROOT} .steps nav button.on{background:var(--surface);color:var(--ink)}
${ROOT} #toast{background:rgba(29,29,31,.94);color:#fff}
${ROOT} .callout{background:color-mix(in srgb,var(--surface) 92%,transparent);color:var(--ink)}
${ROOT} .callout span,${ROOT} .callout small{color:var(--muted)}
:root[data-theme=dark] ${ROOT}{--p-bg:#151517;--p-grid:#242428;--p-room:#1E1E22;--p-ink:#F5F5F7;--p-muted:#A1A1A6;--p-wall:#E5E5EA;--p-edge:#1A1A1D;--p-bg3d:#141416;--p-floor3:#26262B;--p-room3:#2C2C31;--p-wall3:#6E7880;--under-filter:grayscale(1) invert(.85)}
@media (prefers-color-scheme: dark){:root:not([data-theme=light]) ${ROOT}{--p-bg:#151517;--p-grid:#242428;--p-room:#1E1E22;--p-ink:#F5F5F7;--p-muted:#A1A1A6;--p-wall:#E5E5EA;--p-edge:#1A1A1D;--p-bg3d:#141416;--p-floor3:#26262B;--p-room3:#2C2C31;--p-wall3:#6E7880;--under-filter:grayscale(1) invert(.85)}}
@container pyronsim (max-width:820px){${ROOT}{height:auto;min-height:0;overflow:visible}}
/* Tablet a menší notebook (plocha 821–1180 px): užší panely, méně popisků */
@container pyronsim (min-width:821px) and (max-width:1180px){
  ${ROOT} .side{width:176px;padding:12px 8px}
  ${ROOT} .side .tool{font-size:12.5px;padding:0 8px}
  ${ROOT} .side .tool kbd{display:none}
  ${ROOT} .panel{width:272px;padding:14px}
  ${ROOT} .kpi{padding:8px 10px}${ROOT} .kpi .ic{display:none}
  ${ROOT} .steps .hint2{display:none}
  ${ROOT} .sub{flex-wrap:wrap;gap:6px}
}
.pyron-sim-wrap{container:pyronsim / inline-size;width:100%}
`;
fs.mkdirSync('public/sim', { recursive: true });
fs.writeFileSync('public/sim/sim.css', '/* GENEROVÁNO scripts/build-sim.mjs – neupravovat ručně */\n' + css.toString() + theme);

// ---------- JS ----------
let js = fs.readFileSync(`${SRC}/js/app.js`, 'utf8');
const must = (a, b) => { if (!js.includes(a)) throw new Error('Nenalezeno v app.js: ' + a); js = js.split(a).join(b); };
must('(function(){\nvar PAL={};', `(function(){\nvar SIMROOT=document.querySelector('${ROOT}'); if(!SIMROOT) return;\nvar __dead=false, __ls=[];\nfunction __on(t,f){ window.addEventListener(t,f); __ls.push([t,f]); }\nvar PAL={};`);
must('getComputedStyle(document.documentElement)', 'getComputedStyle(SIMROOT)');
must('document.body.dataset', 'SIMROOT.dataset');
must('document.querySelectorAll(', 'SIMROOT.querySelectorAll(');
must("window.addEventListener('keydown',", "__on('keydown',");
must("window.addEventListener('keyup',", "__on('keyup',");
must('function loop(ts){', 'function loop(ts){ if(__dead) return;');
must("window.matchMedia&&matchMedia('(max-width:820px)').matches", '(SIMROOT.clientWidth<=820)');
must("'Knihovna Three.js není načtena (assets/vendor/three-bundle.min.js).'", "'Knihovna Three.js není načtena.'");
must('window.__evak={', `// Přepnutí světlého/tmavého režimu PYRONu: překreslit barvy plánu
var __mo=new MutationObserver(function(){ loadPal(); try{ if(scene) scene.background=new TH.Color(PAL.bg3d); }catch(e){} redraw=true; dirty3d=true; peopleVer++; });
__mo.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
// Změna šířky (otočení tabletu, zúžení okna): na úzké ploše jen jeden pohled, překreslení plátna
var __ro=new ResizeObserver(function(){ if(__dead) return; if(SIMROOT.clientWidth<=820&&viewMode==='split') setView('2d'); resize2d(); redraw=true; });
__ro.observe(SIMROOT);
window.__pyronSim={
  adopt:function(m){ adoptModel(m); },
  newModel:function(name,sub){ var nm=emptyModel(); nm.name=name||'Nový scénář'; nm.sub=sub||''; adoptModel(nm); },
  serialize:function(){ return JSON.parse(serializeM()); },
  summary:function(){ var st=stats(); return {persons:st.n,exits:M.exits.length,aset_s:M.p.aset,rset_s:S?Math.round(S.T*10)/10:null,trapped:S?S.trapped:null,floors:(M.fl&&M.fl.n)||1}; },
  name:function(){ return M.name; },
  run:function(){ $('runBtn').click(); },
  importFile:function(){ $('fileIn').click(); },
  toast:toast,
  destroy:function(){ __dead=true; __mo.disconnect(); __ro.disconnect(); __ls.forEach(function(x){ window.removeEventListener(x[0],x[1]); }); try{ if(V3.ok&&renderer){ renderer.dispose(); } }catch(e){} }
};
window.__evak={`);
js = renameClasses(js);
fs.writeFileSync('public/sim/sim.js', '/* GENEROVÁNO scripts/build-sim.mjs – neupravovat ručně */\n' + js);

// ---------- HTML ----------
const html = fs.readFileSync(`${SRC}/index.html`, 'utf8');
let body = html.slice(html.indexOf('<body'), html.indexOf('</body>'));
body = body.slice(body.indexOf('>') + 1);
body = body.replace(/<script[^>]*><\/script>\s*/g, '');
body = body.replace(/(src|href)="assets\//g, '$1="/legacy/evakuace/assets/');
body = renameClasses(body);
const attrs = html.match(/<body([^>]*)>/)[1].trim();
fs.writeFileSync('src/components/sim-markup.ts',
  `// GENEROVÁNO scripts/build-sim.mjs – neupravovat ručně\nexport const SIM_ROOT_ATTRS = ${JSON.stringify(attrs)};\nexport const SIM_MARKUP = ${JSON.stringify(body)};\n`);
console.log('✓ public/sim/sim.css, public/sim/sim.js, src/components/sim-markup.ts');
