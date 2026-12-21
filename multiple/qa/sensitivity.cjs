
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
 await p.goto(url+'#home');
 const result=await p.evaluate(()=>{
 const bad=[],inactive={},dups=[],links=new Set();let n=0;
 for(const s of MODELABLE)for(const [k] of TOOLS){
  const M=mctx(s),tool=T[k],v=tidy(tool.init(M));
  const div=document.createElement('div');div.innerHTML=tool.inputs(M,v);
  const old=tool.out(M,v);
  for(const e of div.querySelectorAll('input[data-k]')){
    const f=e.dataset.k,sp=SPEC[f]||{},a=Number(e.value),b=a+(a+1>sp.max?-1:1);
    const out=tool.out(M,{...v,[f]:b});n++;
    if(out===old && [sp.min,sp.max].every(n=>tool.out(M,{...v,[f]:n})===old))inactive[k+'.'+f]=(inactive[k+'.'+f]||0)+1;
    for(const x of [sp.min,sp.max])if(Number.isFinite(x)){
     try{const edge=tool.out(M,{...v,[f]:x});if(/\b(NaN|undefined|Infinity)\b/.test(edge))bad.push([s,k,f,x])}catch(err){bad.push([s,k,f,x,err.message])}
    }
  }
 }
 for(const view of Object.keys(VIEWS)){
 const panel=document.createElement('div');panel.innerHTML=VIEWS[view].render('');
 for(const el of panel.querySelectorAll('[id]'))if(panel.querySelectorAll('[id="'+el.id+'"]').length>1)dups.push(view+' '+el.id);
 for(const el of panel.querySelectorAll('a[href]'))links.add(el.getAttribute('href'));
 }
 return {n,bad:bad.slice(0,8),inactive,dups,unknown:[...links].filter(s=>!VIEWS[s.slice(1).split('-')[0]])}
 });console.log(result);assert.deepEqual(result.bad,[]);assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
