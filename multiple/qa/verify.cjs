
const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const {pathToFileURL}=require('node:url');
const url=pathToFileURL(process.argv[2]||__dirname+'/index.html').href;
const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--disable-background-networking','--disable-component-update','--disable-sync','--no-default-browser-check']});
const errors=[],failed=[],requests=[];
try {
 const context=await browser.newContext({offline:true,viewport:{width:1440,height:900}});
 const pg=await context.newPage();
 pg.setDefaultTimeout(2800);
 pg.on('pageerror',e=>errors.push(e.message));pg.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,180))});
 pg.on('request',r=>{if(!r.url().startsWith('file:'))requests.push(r.url().slice(0,100))});
 const loc=s=>pg.locator(s),click=s=>loc(s).first().click(),size=width=>pg.setViewportSize({width,height:880});
 async function visit(hash){
   await pg.goto(url+'#'+hash);
   await pg.waitForSelector(`#screen[data-page="${hash.split('-')[0]}"] h1`);
   await pg.evaluate(()=>document.fonts.ready);
 }
 async function test(name,fn){
   try {await fn();console.log('PASS',name)}
   catch(e){failed.push(name);console.error('FAIL',name,e.message.slice(0,280))}
 }
 await visit('home');
 await test('About panel carries the self-contained brand signature',async()=>{
  await click('[data-foot=about]');
  try{assert(await loc('#dlg .signature svg').isVisible())}finally{await pg.keyboard.press('Escape')}
 });
 await test('Watchlist and movers use the same saved NVDA quote',async()=>{
  const value=await loc('.quote[href="#analysis-nvda"] .qlast b').textContent();
  const second=await loc('.movetbl tr:has(a[href="#analysis-nvda"]) td:nth-child(2)').textContent();
  assert.equal(value,'121.52');assert.equal(second,value);
 });
 await test('Tablet sidebar opens text labels and closes again',async()=>{
  await size(990);await click('#sidebarbtn');assert(await loc('#nav a span').first().isVisible());
  await pg.keyboard.press('Escape');assert(!await loc('#nav a span').first().isVisible());
 });
 await test('Mobile brand remains visible when menu is closed',async()=>{
  await size(390);assert(await loc('.topbar').getByText('multiple',{exact:true}).isVisible());
 });
 await test('Phone menu navigates to research',async()=>{
  await size(390);await click('#sidebarbtn');await click('#nav a[href^="#analysis"]');await pg.waitForSelector('.firm');
  assert(await loc('.firmhead').innerText().then(t=>t.includes('Apple')));
 });
 await size(1440);await visit('home');
 await test('Chart range, comparison, keyboard, expansion, exit',async()=>{
  await click('[data-market="1"]');await click('[data-period="3M"]');await click('#compare');
  assert.equal(await loc('.plotlegend span').count(),4);
  await loc('#plot svg').focus();await pg.keyboard.press('ArrowLeft');assert(await loc('.plotinfo').isVisible());
  await click('#maximize');assert(await loc('#indexcard.wide').isVisible());await pg.keyboard.press('Escape');
  assert.equal(await loc('.wide').count(),0);
 });
 await test('Changing workspace closes expanded chart and restores scroll',async()=>{
  await click('#maximize');await pg.keyboard.press('F3');await pg.waitForSelector('.firm');
  assert.notEqual(await pg.evaluate(()=>getComputedStyle(document.body).overflow),'hidden');
 });
 await pg.reload();await visit('home');
 await test('Customize and watchlist edits persist locally',async()=>{
   await click('#customize');await click('.checks input[value="sector"]');await click('.dlg .pri');
   assert.equal(await loc('#sectors').count(),0);
   await click('#editwatch');await click('.checks input[value="JPM"]');await click('.dlg .pri');
   await pg.reload();await pg.waitForSelector('.quote[href="#analysis-jpm"]');assert.equal(await loc('#sectors').count(),0);
   await click('#customize');await click('.checks input[value="sector"]');await click('.dlg .pri');
   await click('[data-movers="losers"]');assert(await loc('.movetbl tbody').innerText().then(t=>t.includes('SLS')));
   await click('[data-heatn="60"]');assert.equal(await loc('.tmt').count(),60);
 });
 await test('Company search and DCF assumption recalculate',async()=>{
   await pg.keyboard.press('Meta+k');await pg.keyboard.type('Apple');await pg.keyboard.press('Enter');
   await pg.waitForSelector('.firmhead');await click('.firmactions .primary');
   await pg.waitForSelector('#mout .kpi');
   const before=await loc('#mout .kpi b').first().textContent();
   await loc('#minb input').first().fill('13');
   assert.notEqual(await loc('#mout .kpi b').first().textContent(),before);
   await click('[data-mreset]');assert.equal(await loc('#mout .kpi b').first().textContent(),before);
 });
 await test('Search finds companies outside the full-data list',async()=>{
   await pg.keyboard.press('Meta+k');await loc('#cmd').fill('ORCL');await pg.keyboard.press('Enter');
   await pg.waitForSelector('.firmhead:has-text("Oracle")');
 });
 await test('Screener, portfolio and theme work without internet',async()=>{
   await visit('screen');await loc('#scq').fill('NVIDIA');assert.equal(await loc('#scres tbody tr').count(),1);
   await visit('portfolio');await loc('#psym').fill('AMD');await loc('#pq').fill('2');await loc('#pc').fill('130');await click('#pform button[type=submit]');
   await pg.waitForSelector('#pbody a[href="#analysis-amd"]');await click('#themebtn');await pg.reload();
   await pg.waitForSelector('#pbody a[href="#analysis-amd"]');assert.equal(await loc('html').getAttribute('data-theme'),'light');
 });
 await test('Phone search opens an offline company from the suggestions',async()=>{
   await size(390);await visit('home');await click('#mobilesearch');await pg.keyboard.type('MSFT');
   await click('#sugg li');await pg.waitForSelector('.firmhead:has-text("Microsoft")');
 });
 await test('Phone models put the valuation in view and allow changing company and inputs',async()=>{
   await size(390);await visit('models-dcf-aapl');
   const bounds=await loc('#mout .kpi').first().boundingBox();
   assert(bounds && bounds.y<630,'Valuation begins below the first screen at '+bounds?.y);
   const tabs=await loc('.modelhead nav').evaluate(el=>[el.clientWidth,el.scrollWidth]);
   assert.equal(tabs[1],tabs[0],'Model switcher should fit on a phone');
   await loc('#msym').selectOption('MSFT');await pg.waitForURL('**#models-dcf-msft');
   await click('#toggleinputs');assert(await loc('#minb input').first().isVisible());
   await click('#toggleinputs');assert(!await loc('#minb input').first().isVisible());
 });
 await test('11 workspaces and all model tabs fit desktop and mobile',async()=>{
  const issues=[];
  for(const width of [1440,390,320,1024]){
   await size(width);
   for(const hash of ['home','dash','macro','news','earn','analysis-nvda','screen','options','watch','portfolio',...['master','dcf','eps','lbo','stmt','comps','ma'].map(m=>'models-'+m+'-aapl')]){
    await visit(hash);
    const r=await pg.evaluate(()=>[document.documentElement.scrollWidth,document.querySelector('main').innerText.match(/NaN|undefined|Infinity/g),document.querySelector('main').innerText.length]);
    if(r[0]>width||r[1]||r[2]<60)issues.push([width,hash,r]);
   }
  }
  if(issues.length)console.log(JSON.stringify(issues));assert.equal(issues.length,0);
 });
 console.log('Uncaught or console errors',errors,'External requests',requests);
 assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
}finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});

