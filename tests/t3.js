const {chromium}=require('playwright');(async()=>{
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:1500,height:900}});const e=[];p.on('pageerror',x=>e.push(x.message));p.on('console',m=>m.type()==='error'&&e.push(m.text()));
await p.goto('file:///home/claude/Pyron/index.html');await p.waitForTimeout(1200);
await p.click('text=Ukázka').catch(()=>{});await p.waitForTimeout(800);
// fire avoidance: min distance of any path point to fire
const r=await p.evaluate(()=>{const E=window.__evak;const M=E.M;const out={};
 for(const R of [0,1.5,3]){M.p.fireR=R;const S=E.runSim();const f=M.fire;let md=1e9;
  for(let i=0;i<S.n;i++){ for(let k=0;k<S.frames.length;k++){const a=S.frames[k].a||S.frames[k]; const x=a[2*i],y=a[2*i+1]; const x0=S.frames[0][2*i],y0=S.frames[0][2*i+1]; if(x===x&&Math.hypot(x-x0,y-y0)>0.5){const d=Math.hypot(x-f.x,y-f.y); if(d<md) md=d;}} }
  out[R]={T:S.T.toFixed(1),minDist:md.toFixed(2),trapped:S.trapped};}
 return out;}).catch(x=>String(x));
console.log(JSON.stringify(r));
await p.screenshot({path:'f1.png'});
// floors
await p.evaluate(()=>{document.getElementById('addFl').click();});await p.waitForTimeout(600);
const fl=await p.evaluate(()=>{const M=window.__evak.M;return {cur:M.fl.cur,n:M.fl.n,walls:M.walls.length}});console.log(JSON.stringify(fl));
await p.evaluate(()=>{document.querySelector('[data-f="1"]').click();});await p.waitForTimeout(600);
console.log(JSON.stringify(await p.evaluate(()=>{const M=window.__evak.M;return {cur:M.fl.cur,walls:M.walls.length,ser:JSON.parse(window.__evak.serialize()).fl.n}})));
await p.screenshot({path:'f2.png'});
// slider
await p.evaluate(()=>{document.querySelector('#pa').closest('.fld').querySelector('input.rs').value=900;document.querySelector('#pa').closest('.fld').querySelector('input.rs').dispatchEvent(new Event('input'))});
console.log('aset',await p.evaluate(()=>window.__evak.M.p.aset), 'sliders',await p.evaluate(()=>document.querySelectorAll('.fld.sl').length));
console.log('errs',e);await b.close()})()
