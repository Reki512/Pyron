const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file:///home/claude/Pyron/index.html');await p.waitForTimeout(500);
const r=await p.evaluate(()=>{
 const E=window.__evak, M=E.M, out={};
 function run(tag){const S=E.runSim(); out[tag]={T:+S.T.toFixed(1),alarm:+S.tAlarm.toFixed(1),src:S.alarmSrc,tDet:+S.tDet.toFixed(1),tS:S.tS,smoke:S.smokeCells.length,trapped:S.trapped,n:S.n};}
 run('demo');
 const items=M.items.slice(); M.items=[]; run('bez prvku');
 M.items=items.filter(i=>i.type==='th'); run('jen hlasic');
 M.items=items; M.rooms.forEach(r=>r.mat='A1'); run('vse A1');
 M.rooms.forEach(r=>r.mat='F'); run('vse F');
 M.rooms.forEach(r=>r.mat='C');
 // sprinkler v mistnosti pozaru
 M.items=items.concat([{id:99,type:'sp',x:15,y:6,z:2.7,name:'sp',cov:6}]); run('sprinkler u pozaru');
 M.items=items.concat([{id:98,type:'ot',x:15,y:6,z:2.7,name:'ot',cov:6}]); run('OTK');
 M.items=items; M.p.handF=1; run('handF 1'); M.p.handF=.4; run('handF .4'); M.p.handF=.6;
 M.fire.kind='smoke'; run('smoke kind');
 return out;});
console.log(JSON.stringify(r,null,1));console.log('errs',errs);await b.close();})();
