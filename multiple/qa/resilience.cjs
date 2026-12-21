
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
 await p.goto(url+'#portfolio');
 const go=async h=>{await p.goto(url+'#'+h);await p.waitForTimeout(100)};
 const failures=[];
 await p.evaluate(()=>{store.set('port',[{s:'NVDA',q:4,c:91.25}]);store.set('watch',['NVDA','ORCL'])});await p.reload();
 assert.equal(await p.evaluate(()=>portCalc().tc),365);await go('watch');assert.equal(await p.locator('#wtable tbody tr').count(),2);
 await p.click('[data-wreset]');await p.click('#dlg button');assert.equal(await p.locator('#wtable tbody tr').count(),2);
 await go('models-stmt-amd');assert((await p.locator('#mout').innerText()).includes('falls below zero'));
 for(const tab of ['cf','bs','is']){await p.click('[data-stab='+tab+']');assert(await p.locator('[data-p=stmt] tbody tr').count()>3)}
 await go('models-ma-aapl');await p.selectOption('#tgt','NVDA');await p.reload();assert.equal(await p.inputValue('#tgt'),'NVDA');
 await go('models-master-aapl');for(let i=0;i<6;i++)await p.click('[data-scen="'+i+'"]');
 await go('models-dcf-aapl');await p.fill('#f-netMargin','23');await p.press('#f-netMargin','Tab');assert((await p.locator('[data-p=dproj]').innerText()).includes('Net income'));
 await go('options-aapl');await p.click('[data-otype=p]');await p.click('[data-oside=s]');await p.click('[data-oreset]');assert.equal(await p.locator('[data-oside=l]').getAttribute('aria-pressed'),'true');
 await p.evaluate(()=>{for(const [k,v] of Object.entries({port:[null],watch:{},prices:{MSFT:'error'},screen:{v:null},models:{'master:AAPL':{_sc:9}},'option.MSFT':{sym:'MSFT'}}))localStorage.setItem('multiple.pro.v2.'+k,JSON.stringify(v))});
 for(const h of ['portfolio','watch','screen','models-master-aapl','options-msft','analysis-msft']){
 await go(h);await p.reload();await p.waitForTimeout(50);
 if(!await p.locator('#screen').innerText().catch(()=>''))failures.push(h);
 }
 console.log({failures,errors:[...new Set(errors)]});assert.deepEqual(failures,[]);assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})
