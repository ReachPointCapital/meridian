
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
 const result=await p.evaluate(()=>MODELABLE.map(s=>{
 const m=mctx(s),v=T.lbo.init(m),p=lboParams(m,v),r=lboReturns(p);
 const scenario={...p,entryMultiple:3,intRate:2,capexPct:2,ebitdaMargin:40,revGrowth:10};
 const run=(key,x)=>lboReturns({...scenario,[key]:x});
 return {s,tax:r.years.some(y=>y.tax>0),cash:r.years.some(y=>y.fcf>0),taxWorks:run('taxRate',10).years[0].tax!==run('taxRate',35).years[0].tax,sweepWorks:run('sweepPct',0).exitDebt!==run('sweepPct',100).exitDebt,ok:r.valid&&Math.abs(r.purchaseEV+r.fees-r.equity-r.totalDebt)<0.01}
 }));
 console.table(result);assert(result.every(x=>x.ok&&x.taxWorks&&x.sweepWorks));assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})
