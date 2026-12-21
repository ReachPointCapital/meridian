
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
 await p.goto(url);await p.evaluate(()=>document.fonts.ready);
 const el=s=>p.locator(s), click=s=>el(s).first().click(),txt=s=>el(s).first().innerText();
 assert.equal(await el('[data-density="pro"][aria-pressed=true]').count(),1,'Pro opens by default');
 assert.equal(await el('.marketstrip button').count(),6);
 assert.equal(await el('.prowatch .quote').count(),8);
 assert.equal(await el('.mapgrid a').count(),30);
 assert.equal(await el('.sectorrow').count(),11);
 assert((await el('.mapgrid').boundingBox()).y<620);
 assert.equal((await el('.breadthbar [data-n]').evaluateAll(nodes=>nodes.reduce((sum,x)=>sum+Number(x.dataset.n),0))),278);
 console.log('PASS market strip, watchlist, sector coverage, map and breadth');
 await click('[data-wkey=change]');assert.equal(await txt('.prowatch .quote .stk'),'META');
 await click('[data-wkey=change]');assert.equal(await txt('.prowatch .quote .stk'),'NVDA');
 await click('[data-wmode=returns]');assert((await txt('.prowatch')).includes('1M'));
 await click('[data-wmode=quotes]');
 await click('[data-period="1Y"]');assert((await txt('.statbar')).includes('+1.82%'));
 await click('[data-period="3M"]');assert((await txt('.statbar')).includes('−8.27%'));
 await click('#compare');assert.equal(await el('.plotlegend span').count(),4);
 await click('[data-heatn="60"]');assert.equal(await el('.mapgrid a').count(),60);
 await click('[data-book=fx]');assert((await txt('#crossbook')).includes('EUR/USD'));
 await click('[data-events=earnings]');assert.match(await txt('.events'),/EPS/i);
 await click('[data-tape="^TNX"]');assert.match(await txt('#dlg'),/4[.]861/);await p.keyboard.press('Escape');
 console.log('PASS dynamic values, sorting, chart, heatmap, macro detail and calendar');
 await click('[data-density=classic]');assert.equal(await el('.miniwatch').count(),1);
 await p.reload();assert.equal(await el('.miniwatch').count(),1);
 await click('[data-density=pro]');assert.equal(await el('.prowatch').count(),1);
 await click('#themebtn');await p.reload();assert.equal(await el('html').getAttribute('data-theme'),'light');
 await click('#customize');await click('.checks input[value="map"]');await click('.dlg .pri');assert.equal(await el('.mapgrid').count(),0);
 await click('#customize');await click('.checks input[value="map"]');await click('.dlg .pri');
 for(const width of [390,320,768,1024,1200,1280,1366,1440,1728]){
   await p.setViewportSize({width,height:880});
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
   const issues=await p.evaluate(()=>[...document.querySelectorAll('.prowatch .quote,.idxgrid button,.idxdelta,.sectorrow,.statbar,.sheet .blockhead,.headstrip,.pagehead,.proGrid,body')].filter(el=>el.offsetWidth&&el.scrollWidth-el.clientWidth>3).map(el=>[el.className,el.scrollWidth,el.clientWidth]));
   if(issues.length)console.log(width,issues.slice(0,5));assert.equal(issues.length,0);
 }
 assert.deepEqual(errors,[]);
 console.log('PASS Pro / Classic switching and storage, light theme, 9 widths, zero external requests or console errors');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

