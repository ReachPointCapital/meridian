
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
 const findings=await p.evaluate(()=>{
 const issues=[],seen=new Set();
 const fail=(kind,s)=>{if(!seen.has(kind))issues.push([kind,s]);seen.add(kind)};
 const find=(s,html)=>{if(/\b(NaN|undefined|Infinity)\b/.test(html))fail('invalid number or label '+s.split(':')[0],s+' '+html.match(/.{0,50}\b(NaN|undefined|Infinity)\b.{0,50}/)?.[0])};
 const conflicts=KNOWN.filter(s=>CMD_VIEW[s]||CMD_TOOL[s]);
 const differences=D.heat.filter(q=>QUOTE[q.symbol]&&Math.abs(QUOTE[q.symbol].price-q.price)>.005);
 const breaks=KNOWN.filter(s=>!symOk(normalizeSymbol(s)));
 const lengths=FULLS.map(s=>[s,...priceRanges.map(r=>companyBars(actx(s),r).length)]);
 for(const s of KNOWN){
 try{find('company:'+s,VIEWS.analysis.render(s)); find('options:'+s,VIEWS.options.render(s));}
 catch(e){fail('exception',s+e.stack)}
 }
 const unknown=D.earnings.filter(q=>!symOk(q.symbol)&&!extraQuotes.has(q.symbol)).map(q=>q.symbol);
 const perf=[];
 for(const t of PERF_TABS)for(const r of priceRanges){
 const rows=perfRows(t,r);
 if(!rows.length||rows.some(o=>o.y.some(v=>!isFinite(v))||o.t.some((v,i)=>i&&v<=o.t[i-1])))fail('series',t.k+r);
 if(r==='3M'||r==='1M')for(const row of rows){const a=last(row.y),b=perfRet(row.sym,r==='3M'?2:1,mq(row.sym).price);if(Math.abs(a-b)>.01)perf.push([row.sym,r,a,b])}
 }
 const diffs=FULLS.map(s=>[s,QUOTE[s].price,...priceRanges.map(r=>last(companyBars(actx(s),r)).c)]);
 return {issues,conflicts,breaks,lengths,priceMismatch:differences.length,perf:perf.slice(0,5),unknown:unknown.slice(0,10),diffs,expiryPut:bs(100,100,0,5,20,0,false).pITM,nonpositive:KNOWN.filter(s=>QUOTE[s].price<=0),cases:KNOWN.length}
 });
 console.log(JSON.stringify(findings));console.log(errors.slice(0,4));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
