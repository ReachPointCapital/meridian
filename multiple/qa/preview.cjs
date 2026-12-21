
const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const {pathToFileURL}=require('node:url');
const url=pathToFileURL(process.env.PREVIEW_HTML||__dirname+'/index.html').href;
const dest=process.env.PREVIEW_DIR||__dirname+'/review';
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--disable-background-networking','--disable-component-update','--disable-sync','--no-default-browser-check']});
 try{
 const ctx=await browser.newContext({offline:true,deviceScaleFactor:Number(process.env.SCALE||1)});
 const pg=await ctx.newPage();pg.on('pageerror',e=>console.error(e));pg.on('console',e=>{if(e.type()==='error')console.log(e.text().slice(0,310))});
 pg.on('request',r=>{if(!r.url().startsWith('file:'))console.warn('Network attempt',r.url().slice(0,110))});
 for(const arg of process.argv.slice(2)){
   let [size,hash='',name='test']=arg.split(':');
   const [width,height]=size.split('x').map(Number);
   if(await pg.locator('#dlg').count()) await pg.keyboard.press('Escape');
   await pg.setViewportSize({width,height});
   await pg.goto(url+'#'+hash);
   if(name==='markets')await pg.evaluate(()=>window.scrollTo(0,document.getElementById('crossbook').getBoundingClientRect().top+scrollY-65));
   if(name==='classic')await pg.click('[data-density=classic]');
   if(name==='compare'){await pg.click('[data-wmode=returns]');await pg.click('#compare');await pg.click('[data-period="3M"]');await pg.mouse.move(0,0)}
   await pg.evaluate(()=>document.fonts.ready);
   if(name==='brand'){await pg.locator('[data-foot=about]').click();await pg.mouse.move(0,0)}
   await pg.waitForTimeout(200);
   console.log(name,await pg.evaluate(()=>[document.title,document.documentElement.scrollWidth,document.body.scrollHeight,document.querySelector('main')?.innerText.slice(0,80)]));
   await pg.screenshot({path:dest+'/'+name+'.png',animations:'disabled'});
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

