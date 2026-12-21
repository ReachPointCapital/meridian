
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
 await p.click('[data-mtab=stocks]');await p.click('[data-prng="5Y"]');
 await p.mouse.move(0,0);await p.evaluate(()=>document.fonts.ready);
 await p.waitForTimeout(200);
 await p.locator('[data-p=perf]').screenshot({path:'review/final-long.png'});
 await p.screenshot({path:'review/final-global.png'});
 await p.click('[data-stockpick]');await p.uncheck('.symbolchecks input[value=AMZN]');await p.check('.symbolchecks input[value=TSLA]');await p.click('#dlg .pri');
 await p.waitForSelector('#perfro button:has-text("TSLA")');await p.reload();await p.click('[data-mtab=stocks]');await p.waitForSelector('#perfro button:has-text("TSLA")');
 await p.goto(url+'#analysis-aapl');await p.click('[data-range="5Y"]');
 console.log(await p.locator('.historyline').innerText());assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
