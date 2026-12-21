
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
 const failures=[];
 const expect=(ok,label)=>{if(!ok) failures.push(label)};
 const go=async h=>{await p.goto(url+'#'+h);await p.waitForTimeout(75)};
 await go('options-msft');
 const result=await p.evaluate(()=>{
 const cases=[];
 for(const S of [60,100,150])for(const K of [80,100,140])for(const t of [1/365,.25,1])for(const r of [-2,5])for(const v of [15,55]){
 const c=bs(S,K,t,r,v,2,true),put=bs(S,K,t,r,v,2,false);
 if(Math.abs(c.price-put.price-S*Math.exp(-.02*t)+K*Math.exp(-r/100*t))>1e-6||Math.min(c.price,put.price)<-1e-7)cases.push([S,K,t,r,v]);
 }
 return [bs(100,100,0,5,20,0,false).pITM,cases,bs(100,100,1,5,20,0,true).price];
 });
 expect(result[0]===0,'ATM expiry put');expect(!result[1].length,'put-call parity or negative prices '+JSON.stringify(result[1].slice(0,2)));expect(Math.abs(result[2]-10.45058)<.0001,'call reference');
 await p.fill('#f-qty','1.6');await p.keyboard.press('Tab');
 expect(await p.evaluate(()=>OP.v.qty===Number($('#f-qty').value)),'contract state differs from displayed number');
 await p.fill('#f-days','0.4');await p.keyboard.press('Tab');expect(await p.evaluate(()=>OP.v.days===0),'fractional days not committed');
 await p.fill('#cmd','MA');await p.press('#cmd','Enter');await p.waitForTimeout(120);expect(p.url().includes('#analysis-ma'),'MA lookup');
 await go('portfolio');await p.fill('#psym','ORCL');await p.fill('#pq','3');await p.fill('#pc','64');await p.click('#pform [type=submit]');
 expect(await p.evaluate(()=>holdings().length===1&&portCalc().tc===192),'sample holdings mixed with real entry');
 await p.click('[data-pclear]');expect(await p.locator('#dlg').count()===1,'instant wipe without confirmation');await p.keyboard.press('Escape');
 await go('watch');await p.fill('#wsym','^GSPC');await p.click('#wform [type=submit]');
 expect(await p.evaluate(()=>!store.get('watch',WATCH_DEFAULT).includes('^GSPC')),'index accepted as a stock');
 await go('models-lbo-msft');await p.fill('#f-exitYear','4.7');await p.keyboard.press('Tab');expect(await p.evaluate(()=>CUR.v.exitYear===5),'LBO year mismatch');
 await go('home');await p.evaluate(()=>{store.set('watch',['AAPL']);Storage.prototype.setItem=()=>{throw Error('storage blocked')};store.set('watch',['META'])});
 expect(await p.evaluate(()=>store.get('watch',[])[0]==='META'),'stale values on failed local write');
 expect(await p.locator('[role=alert]:visible').count()>0,'no warning on failed local write');
 console.log({failures,errors});assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
