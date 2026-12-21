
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
 const visit=async h=>{await p.goto(url+'#'+h);await p.waitForTimeout(100)};
 await visit('dash');
 for(const r of ['3Y','5Y','Max']){await p.click('[data-prng="'+r+'"]'); assert(await p.locator('#coverage').innerText())}
 await p.click('[data-mtab=stocks]');
 const path=()=>p.locator('#perflines path').first().getAttribute('d');
 let max=await path();await p.click('[data-prng="3Y"]');assert((await path()).length<max.length);
 await visit('analysis-nvda');
 for(const r of ['3Y','5Y','Max']){await p.click('[data-range="'+r+'"]');assert(await p.locator('#cbox svg').count())}
 await visit('analysis-orcl');await p.click('[data-bookmark]');await visit('watch');assert(await p.locator('[data-wrm=ORCL]').count());
 await visit('options-orcl');await p.click('[data-otype=p]');await p.reload();await p.waitForSelector('[data-otype=p][aria-pressed=true]');
 await visit('models-dcf-msft'); await p.fill('#minb input','12.5');await p.keyboard.press('Tab');await p.reload(); await p.waitForSelector('#minb input');assert.equal(Number(await p.locator('#minb input').first().inputValue()),12.5);
 assert.deepEqual(errors,[]); console.log('PASS long charts, extended watchlist, options, saved assumptions');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
