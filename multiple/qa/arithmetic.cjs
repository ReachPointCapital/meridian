
const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(process.argv[2]||__dirname+'/index.html').href;
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--disable-background-networking','--disable-component-update','--disable-sync']});
 try{
 const context=await browser.newContext({offline:true,viewport:{width:1440,height:900}});
 const p=await context.newPage(),errors=[];
 p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url().slice(0,120))});p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,100))});
 p.setDefaultTimeout(3000);
 await p.goto(url+'#home');
 const r=await p.evaluate(()=>{
 const issues=[],report=[];
 for(const s of FULLS){
 const M=mctx(s),{common,val}=dcfCalc(M,T.dcf.init(M));
 const {fcffs,wacc,termGrowth,netDebt,shares}=common;
 const w=wacc/100,g=termGrowth/100;
 let npv=last(fcffs)*(1+g)/(w-g);
 for(const f of [...fcffs].reverse())npv=(npv+f)/(1+w);
 const expected=(npv-netDebt)/shares;
 if(!val.valid||!Number.isFinite(expected)||Math.abs(val.price-expected)>1e-6)issues.push([s,'DCF',val.reason,expected]);
 const {res}=stmtRun(M,T.stmt.init(M));
 if(!res.flags.balanced||res.bs.length!==3||res.bs.some(b=>Math.abs(b.totalAssets-b.totalLiabilities-b.totalEquity)>1))issues.push([s,'balance']);
 for(const range of priceRanges){const pts=companyBars(actx(s),range);if(last(pts).c!==QUOTE[s].price||pts.some((v,i)=>i&&v.t<=pts[i-1].t))issues.push([s,range,'bar order/endpoint'])}
 report.push([s,M.base.lastYear,res.flags.negativeCash,res.flags.negativePPE]);
 }
 const invalid=dcfValuation({fcffs:[100],netDebt:0,shares:1,wacc:5,termGrowth:5});
 if(invalid.valid||invalid.reason!=='growth-exceeds-wacc')issues.push('invalid terminal growth');
 return {issues,report}
 });
 console.log(r);assert.deepEqual(r.issues,[]);
 await p.goto(url+'#portfolio');await p.waitForSelector('#psym');
 for(const [shares,cost] of [[2,100],[3,200]]){
 await p.fill('#psym','MSFT');await p.fill('#pq',String(shares));await p.fill('#pc',String(cost));await p.click('#pform [type=submit]');
 }
 await p.reload();await p.waitForSelector('#pbody a');
 const h=await p.evaluate(()=>portCalc());
 assert.equal(h.tc,800);assert.equal(h.rows[0].h.c,160);assert.equal(h.tv,5*h.rows[0].q.price);assert.equal(h.tpl,h.tv-h.tc);
 await p.click('[data-pclear]');await p.click('#dlg .pri');assert.equal(await p.evaluate(()=>holdings().length),0);
 await p.click('[data-psample]');await p.click('#dlg .pri');assert.equal(await p.evaluate(()=>holdings().length),5);
 assert.deepEqual(errors,[]);console.log('PASS DCF, balance sheets, endpoints, cost averaging, persistence and clear/restore');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
