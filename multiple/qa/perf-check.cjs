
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
 await p.goto(url+'#dash');
 await p.waitForSelector('#perfbox svg');
 for(const w of [1440,390,320,1110]){
 await p.setViewportSize({width:w,height:900});
 for(const tab of ['idx','rate','com','fx','cry']){
 await p.click('[data-mtab="'+tab+'"]');
 for(const r of ['1M','3M']){
 await p.click('[data-prng="'+r+'"]');
 const buttons=p.locator('#perfro button');
 assert.equal(await buttons.count(),tab==='rate'?3:5);
 if(await buttons.nth(1).getAttribute('aria-pressed')==='true')await buttons.nth(1).click(); await buttons.nth(1).click();
 assert.equal(await buttons.nth(1).getAttribute('aria-pressed'),'true');
 await p.locator('#perfbox svg').press('ArrowLeft');
 assert.equal(await p.locator('#perfcur').getAttribute('opacity'),'1');
 assert(await p.evaluate(()=>[...document.querySelectorAll('#perfro,#perfro button,#perfro span')].every(el=>el.scrollWidth<=el.clientWidth+1)&&!document.querySelector('#perfbox path[d*="NaN"]')),w+tab+r);
 }
 }}
 assert.deepEqual(errors,[]);console.log('PASS 5 groups, both ranges, 4 sizes, focus, keyboard, offline');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
