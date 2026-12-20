const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:1500,height:900}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto('file:///home/claude/Pyron/index.html');await p.waitForTimeout(1500);
await p.screenshot({path:'a-edit.png'});
await p.click('#runBtn');await p.waitForTimeout(500);await p.click('#playBtn');await p.waitForTimeout(4000);
await p.screenshot({path:'a-sim.png'});
// projekty
await p.click('#mods [data-mod=proj]');await p.waitForTimeout(300);await p.fill('#pName','Test budova');await p.click('#pSave');await p.waitForTimeout(300);
await p.screenshot({path:'a-proj.png'});
const n=await p.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('pyron.projects.v1')||'{}')).length);
await p.click('[data-open]');await p.waitForTimeout(500);
const r=await p.evaluate(()=>({items:window.__evak.M.items.length,groups:window.__evak.M.groups.length,pts:window.__evak.M.groups[0].pts.length,sim:!!window.__evak.runSim()}));
// import OBJ
await p.click('#newBtn');await p.click('#mods [data-mod=sim]');
await p.setInputFiles('#fileIn','budova.obj');await p.waitForTimeout(3500);
await p.screenshot({path:'a-import.png'});
console.log('saved',n,r,'errs',errs.slice(0,5));await b.close();})();
