const {chromium}=require('playwright');(async()=>{
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:1500,height:900}});const e=[];p.on('pageerror',x=>e.push(x.message));p.on('console',m=>m.type()==='error'&&e.push(m.text()));
await p.goto('file:///home/claude/Pyron/index.html');await p.waitForTimeout(1000);
await p.setInputFiles('#fileIn','budova2.obj');await p.waitForTimeout(3500);
console.log(JSON.stringify(await p.evaluate(()=>{const M=window.__evak.M;return {n:M.fl.n,cur:M.fl.cur}})));
await p.screenshot({path:'g1.png'});
await p.click('[data-f="2"]');await p.waitForTimeout(1500);await p.screenshot({path:'g2.png'});
console.log('errs',e);await b.close()})()
