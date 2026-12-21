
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
 const go=async h=>{await p.goto(url+'#'+h);await p.waitForTimeout(70)};
 const click=s=>p.locator(s).first().click(), num=s=>p.locator(s).count();
 const check=async h=>{
 const text=await p.locator('#screen').innerText();
 assert(!/NaN|undefined|Infinity/.test(text),h+' '+text.match(/.{0,25}(?:NaN|undefined|Infinity).{0,25}/)?.[0]);
 assert(!await num('#screen path[d*=NaN]'),h);assert.equal(errors.length,0,errors.join('; '));
 };
 await go('dash');
 console.log(await p.evaluate(()=>[KNOWN.length,MODELABLE.length,archive.length]));
 await click('[data-prng="3Y"]');await click('[data-importhistory]');
 const upload=data=>p.setInputFiles('#pricefile',{name:'quotes.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await upload([{date:'bad'}]);await click('#dlg .pri');await p.waitForSelector('#importstatus:text("Check")');
 await upload(Array.from({length:36},(_,i)=>({date:new Date(Date.UTC(2023,i,1)).toISOString().slice(0,10),close:4300+i*10})));
 await click('#dlg .pri');await p.waitForSelector('#coverage:text("2023")');await p.reload();await click('[data-prng=Max]');await p.waitForSelector('#coverage:text("2023")');
 await go('home');await click('[data-period="3Y"]');await check('home');await click('#compare');await check('home cmp');
 await go('news');await click('#nlist .story');await click('#dlg .pri');await click('[data-nsym=Saved]');await p.waitForSelector('#nlist .story');await check('news');
 await go('earn');await click('[data-ewho=watch]');await click('[data-espan=all]');await click('[data-esym=NVDA]');await check('earn');
 await go('screen');await p.fill('#scq','oracle');await p.reload();await p.waitForSelector('#scres .tk');assert.equal(await p.inputValue('#scq'),'oracle');await click('#scres .tk');
 await click('a[href="#portfolio-orcl"]');await p.waitForSelector('#pq');assert.equal(await p.inputValue('#psym'),'ORCL');await p.fill('#pq','5');await p.fill('#pc','40');await click('#pform [type=submit]');await click('[data-pedit=ORCL]');await p.fill('#editqty','10');await click('#dlg .pri');await p.reload();await p.waitForSelector('[data-pedit=ORCL]');assert.equal(await p.evaluate(()=>holdings().find(h=>h.s==='ORCL').q),10);await check('positions');
 await go('analysis-msft');await click('[data-range="5Y"]');await click('[data-vs]');await p.waitForSelector('#leg:has-text("SPY")');
 for(const h of ['home','macro','portfolio','watch','analysis-aapl','analysis-spy','analysis-orcl','options-nvda','options-orcl','earn','news','screen']){await go(h);await check(h)}
 for(const s of await p.evaluate(()=>MODELABLE))for(const k of ['master','dcf','eps','lbo','stmt','comps','ma']){const h='models-'+k+'-'+s;await go(h);await check(h);assert(await num('#mout'),h)}
 console.log('PASS import and reload, saved headlines, earnings, screener, portfolio edit, SPY, all model tabs by company');
 await go('dash');
 for(const w of [1440,390,320]){
 await p.setViewportSize({width:w,height:900});
 for(const t of ['idx','rate','com','fx','stocks','cry']){
 await click('[data-mtab='+t+']');
 for(const r of ['1M','3M','1Y','3Y','5Y','Max']){
 await click('[data-prng="'+r+'"]');await check(t+r);
 const issues=await p.evaluate(()=>[...document.querySelectorAll('#perfro span,#perfro b,[data-p=perf] .ph,[data-p=mk] .ph')].filter(x=>x.scrollWidth>x.clientWidth+2).map(x=>x.innerText));
 if(issues.length)console.log(w,t,r,issues);
 }
 }}
 assert.deepEqual(errors,[]);console.log('PASS 108 chart states, offline');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
