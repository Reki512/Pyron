// Sestaví "nativní" verzi evakuačního simulátoru pro vložení přímo do stránky PYRONu (bez iframe).
// Zdroj: public/legacy/evakuace (samostatná verze zůstává beze změny).
// Výstup: public/sim/sim.css (styly omezené na .pyron-sim, barvy z design systému),
//         public/sim/sim.js (skript vázaný na kořen .pyron-sim, s úklidem při odchodu ze stránky),
//         src/components/sim-markup.ts (HTML simulátoru bez vlastní hlavičky).
// Spuštění: node scripts/build-sim.mjs
import fs from 'node:fs';
import postcss from 'postcss';
import ts from 'typescript';

const SRC = 'public/legacy/evakuace';
// Třídy, které se jmenují stejně jako v design systému PYRONu: v simulátoru se přejmenují (izolace stylů)
const CLASH = ['btn', 'row', 'card', 'chart', 'empty', 'kv', 'bars', 'ev'];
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
  // Barvy rozhraní přebírá z design systému PYRON 
  if (rule.selector === ROOT) rule.walkDecls((d) => { if (OWN_VARS.has(d.prop)) d.remove(); });
});
css.walkAtRules('font-face', (a) => a.remove());
// Rozvržení podle šířky plochy simulátoru (ne celého okna): media → container query
css.walkAtRules('media', (a) => { if (/max-width|min-width/.test(a.params)) { a.name = 'container'; a.raws.afterName = ' '; a.params = 'pyronsim ' + a.params.trim(); } });
const theme = `
/* ===== Napojení na design systém PYRON ===== */
${ROOT}{--bg2:var(--surface);--panel:var(--surface);--panel2:var(--surface-2);--panel3:var(--surface-3);--line2:var(--line-2);--teal:var(--accent);--teal2:var(--accent-hover);--blue:var(--accent);
  height:calc(100dvh - var(--topbar) - 110px);min-height:940px;min-width:0;overflow:hidden;padding:0;background:transparent;color:var(--ink);font-family:var(--font);position:relative}
${ROOT} .top{display:none}
${ROOT} #mods{display:none}
${ROOT} .hud{background:var(--surface);border-color:var(--line);box-shadow:var(--shadow)}
${ROOT} .hud:before,${ROOT} .hud:after{display:none}
${ROOT} .ps-btn{background:var(--surface-3);color:var(--ink);border-color:transparent}
${ROOT} .ps-btn.pri{background:var(--primary);color:#fff}
${ROOT} input,${ROOT} select,${ROOT} textarea{background:var(--surface-2);color:var(--ink);border-color:var(--line)}
${ROOT} .tag,${ROOT} .legend,${ROOT} .hint{background:color-mix(in srgb,var(--surface) 86%,transparent);color:var(--ink-2)}
${ROOT} .seg,${ROOT} .steps nav{background:var(--surface-3)}
${ROOT} .seg button.on,${ROOT} .steps nav button.on{background:var(--surface);color:var(--ink)}
${ROOT} #toast{background:rgba(46,28,29,.94);color:#fff}
${ROOT} .callout{background:color-mix(in srgb,var(--surface) 92%,transparent);color:var(--ink)}
${ROOT} .callout span,${ROOT} .callout small{color:var(--muted)}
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
must('window.__evak={', `// Změna šířky (otočení tabletu, zúžení okna): na úzké ploše jen jeden pohled, překreslení plátna
var __ro=new ResizeObserver(function(){ if(__dead) return; if(SIMROOT.clientWidth<=820&&viewMode==='split') setView('2d'); resize2d(); fitView(); redraw=true; });
__ro.observe(SIMROOT);
window.__pyronSim={
  adopt:function(m){ adoptModel(m); },
  newModel:function(name,sub){ var nm=emptyModel(); nm.name=name||'Nový scénář'; nm.sub=sub||''; adoptModel(nm); },
  serialize:function(){ return JSON.parse(serializeM()); },
  summary:function(){ var st=stats(); return {persons:st.n,exits:M.exits.length,aset_s:M.p.aset,rset_s:S?Math.round(S.T*10)/10:null,trapped:S?S.trapped:null,floors:(M.fl&&M.fl.n)||1}; },
  /* Průběh evakuace pro porovnání s výsledky FDS: polohy po 1 s (cm), křivka a vyklizení místností */
  result:function(){ if(!S) return null; var st=Math.max(1,Math.round(1/S.dt)); while(S.n*Math.ceil(S.nFrames/st)>400000) st*=2; var fr=[]; for(var i=0;i<S.nFrames;i+=st) fr.push(i); if(fr[fr.length-1]!==S.nFrames-1) fr.push(S.nFrames-1); var a=new Int16Array(S.n*fr.length*2), clear=M.rooms.map(function(){return 0;}), was=M.rooms.map(function(){return 0;}); fr.forEach(function(f,k){ var F=S.frames[f]; for(var j=0;j<S.n;j++){ var x=F[2*j], y=F[2*j+1], o=(k*S.n+j)*2; if(x!==x){ a[o]=-32768; a[o+1]=-32768; } else { a[o]=Math.round(x*100); a[o+1]=Math.round(y*100); } } });
    S.frames.forEach(function(F,f){ for(var j=0;j<S.n;j++){ var x=F[2*j], y=F[2*j+1]; if(x!==x) continue; for(var r=0;r<M.rooms.length;r++){ var R=M.rooms[r]; if(x>=R.x&&x<=R.x+R.w&&y>=R.y&&y<=R.y+R.h){ clear[r]=f*S.dt; was[r]=1; } } } });
    var u=new Uint8Array(a.buffer), b=''; for(var q=0;q<u.length;q+=8192) b+=String.fromCharCode.apply(null,u.subarray(q,q+8192)); return {v:1,floor:M.fl.cur,n:S.n,t:fr.map(function(f){return Math.round(f*S.dt*100)/100;}),out:fr.map(function(f){return S.outCum[f];}),lims:S.lims.map(function(l){return l?1:0;}),rooms:M.rooms.map(function(r,i){return {name:r.n,clear:was[i]?Math.round(clear[i]*10)/10:null};}),rset:Math.round(S.T*10)/10,alarm:Math.round(S.tAlarm*10)/10,trapped:S.trapped,xy:btoa(b)}; },
  name:function(){ return M.name; },
  run:function(){ $('runBtn').click(); },
  importFile:function(){ $('fileIn').click(); },
  toast:toast,
  destroy:function(){ __dead=true; __ro.disconnect(); __ls.forEach(function(x){ window.removeEventListener(x[0],x[1]); }); try{ if(V3.ok&&renderer){ renderer.dispose(); } }catch(e){} }
};
window.__evak={`);
// Vzorový rodinný dům (stejná data jako v aplikaci) vedle ukázkové budovy v panelu Projekty
const { load } = await import('../tests/ts.mjs'); const { sampleHouse } = await load('sample-house'); const { planToSim } = await load('plan-sim');
const house = planToSim(sampleHouse().map((f) => ({ id: f.name, name: f.name, level: f.level, height: f.height, els: f.els })), 'Rodinný dům (ukázka)', 'vzorový příklad · 3 podlaží').model;
must('id="pDemo">Ukázková budova</button>', 'id="pDemo">Ukázková budova</button><button class="pbtn" id="pHouse">Vzorový rodinný dům</button>');
must("$('pNew').onclick=", "$('pHouse').onclick=function(){ adoptModel(JSON.parse(HOUSE)); renderProj(); };\n  $('pNew').onclick=");
must('function demoModel(){', `var HOUSE=${JSON.stringify(JSON.stringify(house))};\nfunction demoModel(){`);
// ---------- Low-poly postavy, zařízení a vybavení (stejný zdroj jako 3D studio) ----------
const low = ts.transpileModule(fs.readFileSync('src/components/studio/lowpoly.ts', 'utf8'), { compilerOptions: { module: 'ESNext', target: 'ES2019' } }).outputText.replace(/^import .*$/gm, '').replace(/^export (const|function)/gm, '$1').replace(/^export \{\};?$/gm, '');
must('/* ================= 3D ================= */', `/* ================= LOW-POLY ================= */\nvar LOWLIB=(function(){\n${low}\nreturn {createLowpoly:createLowpoly,SHIRTS:SHIRTS,PANTS:PANTS,HAIR:HAIR,SKIN:SKIN}; })();\nvar LOW=null, PP=null, HEAD=null;\nvar ITEQ={ks:'detektor',kt:'detektor',th:'eps',sp:'sprinkler',hp:'hasicak',hy:'hydrant',nl:'osvetleni',ot:'otk',si:'sirena'};\n/* ================= 3D ================= */`);
const fnSwap = (name, code) => { const a = js.indexOf('function ' + name + '('); if (a < 0) throw new Error('Nenalezena funkce ' + name); let i = js.indexOf('{', a), d = 0; for (; i < js.length; i++) { if (js[i] === '{') d++; else if (js[i] === '}' && !--d) break; } js = js.slice(0, a) + code + js.slice(i + 1); };
must('OBJLoader=P.OBJLoader; STLLoader=P.STLLoader;', 'OBJLoader=P.OBJLoader; STLLoader=P.STLLoader; LOW=LOWLIB.createLowpoly(TH);');
fnSwap('buildPeople', `function buildPeople(list){
  if(PP){ PP.all.forEach(function(m){ peopleG.remove(m); m.geometry.dispose(); m.material.dispose(); m.dispose(); }); PP=null; } agentsMesh=null; HEAD=null; if(!list.length) return;
  var P=LOW.parts(list.length>60), n=list.length, all=[], C=new TH.Color(), wn=list.filter(Boolean).length;
  function im(g,count){ var m=new TH.InstancedMesh(g,new TH.MeshLambertMaterial({color:'#ffffff',vertexColors:true}),Math.max(1,count)); m.castShadow=true; m.frustumCulled=false; m.count=count; peopleG.add(m); all.push(m); return m; }
  PP={all:all,lim:list,torso:im(P.torso,n),head:im(P.head,n),hair:im(P.hair,n),arm:im(P.arm,2*n),hand:im(P.hand,2*n),leg:im(P.leg,2*n),shoe:im(P.shoe,2*n),chair:null};
  if(wn){ PP.chair=im(LOW.wheelchair(),wn); }
  HEAD=new Float32Array(n); var L=LOWLIB; function col(m,i,c){ C.set(c); m.setColorAt(i,C); }
  list.forEach(function(lim,i){ HEAD[i]=((i*2.399)%6.283); var sh=lim?PAL.lim:L.SHIRTS[(i*7+3)%L.SHIRTS.length], pa=L.PANTS[(i*3+1)%L.PANTS.length], sk=L.SKIN[(i*5+2)%L.SKIN.length], ha=L.HAIR[(i*11+1)%L.HAIR.length]; col(PP.torso,i,sh); col(PP.head,i,sk); col(PP.hair,i,ha); for(var k=0;k<2;k++){ col(PP.arm,2*i+k,sh); col(PP.hand,2*i+k,sk); col(PP.leg,2*i+k,pa); col(PP.shoe,2*i+k,'#2E1C1D'); } });
  all.forEach(function(m){ if(m.instanceColor) m.instanceColor.needsUpdate=true; }); agentsMesh=PP.torso;
}
/* Umístí všechny postavy: at(i) vrací [x,y,z,dx,dy] nebo null, když osoba už budovu opustila. */
function placePeople(at,t){
  if(!PP) return; var B=new TH.Matrix4(), M4=new TH.Matrix4(), T4=new TH.Matrix4(), e=new TH.Euler(), q=new TH.Quaternion(), one=new TH.Vector3(1,1,1), v=new TH.Vector3(), Z=new TH.Matrix4().makeScale(0,0,0), n=PP.lim.length, w=0; Z.setPosition(0,-50,0);
  function local(x,y,z,rx,rz){ e.set(rx,0,rz||0); q.setFromEuler(e); v.set(x,y,z); T4.compose(v,q,one); return M4.multiplyMatrices(B,T4); }
  for (var i=0;i<n;i++){ var p=at(i), lim=PP.lim[i], k;
    if(!p){ [PP.torso,PP.head,PP.hair].forEach(function(m){ m.setMatrixAt(i,Z); }); for(k=0;k<2;k++) [PP.arm,PP.hand,PP.leg,PP.shoe].forEach(function(m){ m.setMatrixAt(2*i+k,Z); }); if(lim) PP.chair.setMatrixAt(w++,Z); continue; }
    var sp=Math.hypot(p[3],p[4]), mv=sp>0.01; if(mv){ var want=Math.atan2(p[3],p[4]), df=Math.atan2(Math.sin(want-HEAD[i]),Math.cos(want-HEAD[i])); HEAD[i]+=df*0.35; }
    e.set(0,HEAD[i],0); q.setFromEuler(e); v.set(p[0],p[2],p[1]); B.compose(v,q,one); var sw=mv&&!lim?Math.sin(t*5.5+i*1.7)*0.55:0, dy=lim?-0.42:0, bz=lim?-0.08:0;
    local(0,dy,bz,0); PP.torso.setMatrixAt(i,M4); PP.head.setMatrixAt(i,M4); PP.hair.setMatrixAt(i,M4); if(lim){ local(0,0,0,0); PP.chair.setMatrixAt(w++,M4); }
    for(k=0;k<2;k++){ var s=k?1:-1, ph=k?sw:-sw; local(LOW.SHOULDER[0]*s,LOW.SHOULDER[1]+dy,bz,lim?-0.75:-ph*0.8,s*0.06); PP.arm.setMatrixAt(2*i+k,M4); PP.hand.setMatrixAt(2*i+k,M4); local(LOW.HIP[0]*s,LOW.HIP[1]+(lim?-0.36:0),0,lim?-1.35:ph,0); PP.leg.setMatrixAt(2*i+k,M4); PP.shoe.setMatrixAt(2*i+k,M4); } }
  PP.all.forEach(function(m){ m.instanceMatrix.needsUpdate=true; });
}`);
{ const a = js.indexOf('  if(agentsMesh){\n    if(simView)'), z = js.indexOf('agentsMesh.instanceMatrix.needsUpdate=true;', a); if (a < 0 || z < 0) throw new Error('Nenalezeno vykreslení osob'); const e = js.indexOf('}', z) + 1; js = js.slice(0, a) + `  if(PP){
    if(simView){ var fa=frameAt(); placePeople(function(i){ var ax=fa.a[2*i], ay=fa.a[2*i+1]; if(ax!==ax) return null; var bx=fa.b[2*i], by=fa.b[2*i+1], dx=0, dy=0; if(bx===bx){ dx=bx-ax; dy=by-ay; ax+=dx*fa.k; ay+=dy*fa.k; } return [ax,ay,S.zs[i]||0,dx,dy]; },simT); }
    else { var flat=[]; M.groups.forEach(function(g){ g.pts.forEach(function(p){ flat.push([p.x,p.y,g.z||0,0,0]); }); }); placePeople(function(i){ return flat[i]||null; },0); }
  }` + js.slice(e); }
must("if(agentsMesh) agentsMesh.visible=!simView||$('lPeople').checked;", "if(PP){ var pv=!simView||$('lPeople').checked; PP.all.forEach(function(m){ m.visible=pv; }); }");
{ const a = js.indexOf("    var m=new TH.Mesh(it.type==='ot'"), z = js.indexOf('m.userData.noPick=true; modelG.add(m); });', a); if (a < 0 || z < 0) throw new Error('Nenalezeno vykreslení zařízení'); js = js.slice(0, a) + `    var q=LOW.EQ[ITEQ[it.type]]||LOW.EQ.jine, z0=it.z||d.z, x=it.x, y=it.y, ry=0;
    if(q.mount==='wall'){ var best=1.2, ws=M.walls.concat(M.doors,M.exits); ws.forEach(function(s){ var ds=distSeg(it.x,it.y,s.a,s.b); if(ds<best){ best=ds; var l2=Math.pow(len(s),2)||1, u=Math.max(0,Math.min(1,((it.x-s.a[0])*(s.b[0]-s.a[0])+(it.y-s.a[1])*(s.b[1]-s.a[1]))/l2)), nx=s.a[0]+u*(s.b[0]-s.a[0]), ny=s.a[1]+u*(s.b[1]-s.a[1]), dx=it.x-nx, dy=it.y-ny, l=Math.hypot(dx,dy); if(l<0.02){ dx=-(s.b[1]-s.a[1]); dy=s.b[0]-s.a[0]; l=Math.hypot(dx,dy)||1; } x=nx+dx/l*0.11; y=ny+dy/l*0.11; ry=Math.atan2(dx,dy); } }); }
    var m=new TH.Mesh(q.build(),new TH.MeshLambertMaterial({vertexColors:true,emissive:on?col:new TH.Color('#000000'),emissiveIntensity:on?0.45:0})); m.scale.setScalar(on?1.7:1.35); m.rotation.y=ry; m.castShadow=true;
    m.position.set(x,q.mount==='ceil'?Math.max(z0,2.7)+0.12:z0,y); ` + js.slice(z); }
must("box(s,2.1,1.05,0.05,s.fire?fdMat:doorMat);", "leaf(s,s.fire?'#A13730':'#A8815A',s.fire?'pozarni':'dvere');");
must("box(s,2.1,1.05,0.08,exitMat);", "leaf(s,'#3B7D4A','vychod');");
must("  M.walls.forEach(function(s){ box(s,3,1.5,0.2,wmat(s.mat)); });", `  function leaf(s,c,k){ var l=len(s); if(l<0.2) return; var m=new TH.Mesh(LOW.door(l,2.1,c,k),new TH.MeshLambertMaterial({vertexColors:true,emissive:k==='vychod'?'#0F5B25':'#000000',emissiveIntensity:.25})); m.position.set((s.a[0]+s.b[0])/2,0,(s.a[1]+s.b[1])/2); m.rotation.y=-Math.atan2(s.b[1]-s.a[1],s.b[0]-s.a[0]); m.castShadow=true; modelG.add(m); }
  (M.furn||[]).forEach(function(f,i){ var m=new TH.Mesh(LOW.furniture(f.fk||'jine',f.w,f.d,f.h||.75,i),new TH.MeshLambertMaterial({vertexColors:true})); m.position.set(f.x,0,f.y); m.rotation.y=-(f.rot||0)*Math.PI/180; m.castShadow=true; m.receiveShadow=true; m.userData.noPick=true; modelG.add(m); });
  M.walls.forEach(function(s){ box(s,3,1.5,0.2,wmat(s.mat)); });`);
{ const a = js.indexOf("fireMesh=new TH.Mesh(new TH.ConeGeometry(0.7"), z = js.indexOf("fireMesh.visible=false; fireLight=", a); if (a < 0 || z < 0) throw new Error('Nenalezen plamen'); js = js.slice(0, a) + "var fgeo=LOW.flame(); fgeo.translate(0,-0.9,0); fireMesh=new TH.Mesh(fgeo,new TH.MeshBasicMaterial({vertexColors:true})); " + js.slice(z); }
must("fireMesh.material.color.set(M.fire.kind==='smoke'?'#8B98A3':'#F97316');", "fireMesh.material.color.set(M.fire.kind==='smoke'?'#8B98A3':'#ffffff');");
// Vybavení z půdorysu jako překážky ve výpočtu a ve 2D
must("  M.doors.forEach(function(d){ each(d,0.3,function(c){ g.blocked[c]=0; });", `  (M.furn||[]).forEach(function(f){ if(f.pass) return; var a=-(f.rot||0)*Math.PI/180, r=Math.hypot(f.w,f.d)/2, ix0=Math.max(0,Math.floor((f.x-r-g.x0)/RES)), ix1=Math.min(g.W-1,Math.floor((f.x+r-g.x0)/RES)), iy0=Math.max(0,Math.floor((f.y-r-g.y0)/RES)), iy1=Math.min(g.H-1,Math.floor((f.y+r-g.y0)/RES)); for(var iy=iy0;iy<=iy1;iy++) for(var ix=ix0;ix<=ix1;ix++){ var px=g.x0+(ix+.5)*RES-f.x, py=g.y0+(iy+.5)*RES-f.y, lx=px*Math.cos(a)-py*Math.sin(a), ly=px*Math.sin(a)+py*Math.cos(a); if(Math.abs(lx)<=f.w/2&&Math.abs(ly)<=f.d/2) g.blocked[ix+iy*g.W]=1; } });
  M.doors.forEach(function(d){ each(d,0.3,function(c){ g.blocked[c]=0; });`);
must("['walls','doors','exits','groups','rooms','items'].forEach(function(k){ if(!Array.isArray(m[k])) m[k]=[]; });", "['walls','doors','exits','groups','rooms','items','furn'].forEach(function(k){ if(!Array.isArray(m[k])) m[k]=[]; });");
must("var FK=['walls','doors','exits','groups','rooms','items','fire'];", "var FK=['walls','doors','exits','groups','rooms','items','furn','fire'];");
must("'beton':'#7B8791','cihla':'#A0634F'", "'beton':'#EFE8E2','cihla':'#C98A73'");
must('.multiplyScalar(0.28)', ".lerp(new TH.Color('#ffffff'),0.72)");
must('d=sz*1.25;', 'd=sz*0.8;');
// Úspora výkonu: 3D se kreslí, jen když se něco děje; stíny se přepočítají jen při změně modelu nebo pohybu osob
must("if(viewMode!=='2d'&&V3.ok&&mode!=='res'){ update3d(); controls.update(); renderer.render(scene,camera); updCallouts(); }", `if(viewMode!=='2d'&&V3.ok&&mode!=='res'){ var nw=performance.now(), mv=controls.update(), run=mode==='sim'&&playing; if(run||dirty3d||mv||nw<wake3||nw-last3>500||(M.fire&&nw-last3>80)){ if(run||dirty3d||nw-shad3>400){ renderer.shadowMap.needsUpdate=true; shad3=nw; } last3=nw; update3d(); renderer.render(scene,camera); updCallouts(); } }`);
must("function loop(ts){", "var wake3=0, last3=0, shad3=0; ['pointerdown','pointermove','pointerup','wheel','keydown','input','click'].forEach(function(t){ SIMROOT.addEventListener(t,function(){ wake3=performance.now()+500; },{passive:true}); });\nfunction loop(ts){");
must("renderer.shadowMap.enabled=true;", "renderer.shadowMap.enabled=true; renderer.shadowMap.autoUpdate=false;");
must("dirLight.position.set(cx+30,50,cz+20); }", "dirLight.position.set(cx+30,50,cz+20); var se=dirLight.shadow.camera, sr=Math.max(8,sz*0.85); se.left=se.bottom=-sr; se.right=se.top=sr; se.updateProjectionMatrix(); renderer.shadowMap.needsUpdate=true; }");
must("scene.add(new TH.HemisphereLight('#ffffff','#B8C0C8',1.0));", "scene.add(new TH.HemisphereLight('#ffffff','#D9CCC2',1.9));");
 must('camera.position.set(cx+d*0.55,d*0.8,cz+d*0.95)', 'camera.position.set(cx+d*0.42,d*1.05,cz+d*0.95)');
// ASET je vždy vstup uživatele: bez zadání se nic nedopočítává a nic se neposuzuje
must('p:{fireR:1.5,aset:486,', 'p:{fireR:1.5,aset:null,'); must("M.p.aset=+this.value||486;", "M.p.aset=+this.value||null;"); must(`max="3600" value="'+p.aset+'">'`, `max="3600" placeholder="nezadáno" value="'+(p.aset==null?'':p.aset)+'">'`);
must("$('kAset').textContent=mm(p.aset);", "$('kAset').textContent=p.aset==null?'nezadáno':mm(p.aset); if(p.aset==null) $('kMar').textContent='—';");
must("$('kMar').textContent=(m<0?'−':'+')+mm(Math.abs(m)); $('kMarB').className='kpi hud '+(m>=60&&S.trapped===0?'':(m>=0?'warn':'bad'));", "$('kMar').textContent=p.aset==null?'—':(m<0?'−':'+')+mm(Math.abs(m)); $('kMarB').className='kpi hud '+(p.aset!=null&&m<0?'bad':'');");
must("  if(m<60) recs.push('Rezerva mezi časem evakuace a kritickými podmínkami je pod 1:00. Zkraťte předevakuační dobu nebo zlepšete únikové cesty.');", "  if(p.aset!=null&&m<0) recs.push('Evakuace trvá déle než zadaný čas ASET.');");
must('Při zadaných parametrech nebyl nalezen žádný problém.', 'Model nenašel fronty ani osoby bez únikové cesty. Neznamená to, že návrh splňuje předpisy.');
{ const a = js.indexOf(`<div class="chip '+(ok?'ok':'no')`), z = js.indexOf(`<button class="btn pri" id="prBtn">`, a); if (a < 0 || z < 0) throw new Error('Nenalezen verdikt'); js = js.slice(0, a) + js.slice(z); }
{ const a = js.indexOf(`<div class="card"><small>Kritické podmínky (ASET)</small>`), z = js.indexOf(`<div class="card"><small>Nejdelší fronta`, a); if (a < 0 || z < 0) throw new Error('Nenalezena rezerva'); js = js.slice(0, a) + `<div class="card"><small>Čas ASET (vstup)</small><b>'+(p.aset==null?'nezadáno':ms(p.aset))+'</b><small>zadává zpracovatel</small></div><div class="card"><small>Rozdíl ASET − RSET</small><b>'+(p.aset==null?'—':(m<0?'−':'+')+ms(Math.abs(m)))+'</b><small>není posouzením bezpečnosti</small></div>` + js.slice(z); }
must(`<div class="mark aset" style="left:'+Math.min(99,p.aset/axis*100)+'%"><em>ASET '+ms(p.aset)+'</em></div>`, `'+(p.aset==null?'':'<div class="mark aset" style="left:'+Math.min(99,p.aset/axis*100)+'%"><em>ASET '+ms(p.aset)+'</em></div>')+'`);
must("  if(M.rooms.length&&s>6){", "  (M.furn||[]).forEach(function(f){ ctx.save(); ctx.translate(sx(f.x),sy(f.y)); ctx.rotate((f.rot||0)*Math.PI/180); ctx.fillStyle=PAL.grid; ctx.strokeStyle=PAL.muted; ctx.lineWidth=1; ctx.globalAlpha=.8; ctx.fillRect(-f.w*s/2,-f.d*s/2,f.w*s,f.d*s); ctx.strokeRect(-f.w*s/2,-f.d*s/2,f.w*s,f.d*s); ctx.restore(); });\n  if(M.rooms.length&&s>6){");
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
