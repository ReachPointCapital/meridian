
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
 for(const [name,w,hash,tab] of [['global',1440,'dash-dark','stocks'],['bright',1440,'dash-light','stocks'],['small',320,'dash-dark','stocks'],['rates',1366,'dash-dark','rate']]){
 await p.setViewportSize({width:w,height:950});
 await p.goto(url+'#'+hash);
 await p.click('[data-mtab="'+tab+'"]');
 await p.click('[data-prng="5Y"]');
 await p.mouse.move(0,0);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(220);
 await p.locator('[data-p=perf]').screenshot({path:'review/'+name+'.png'});
 }
 }finally{await browser.close()}
})()
