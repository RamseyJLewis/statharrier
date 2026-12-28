// Browser checks exercise only the allowlisted synthetic preview on loopback.
// Uses Node's built-ins and the runner's existing Chrome/ChromeDriver; no package install.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm, readdir, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { buildPreview } from './build-preview.mjs';
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function eventually(fn,description,ms=8000){
 const deadline=performance.now()+ms;
 do{if(await fn())return;await pause(70);}while(performance.now()<deadline);
 throw Error('Timed out: '+description);
}
async function driverPort(child){
 return new Promise((resolve,reject)=>{
  let output='';const timeout=setTimeout(()=>done(Error('ChromeDriver did not start')),10000);
  function done(error,port){clearTimeout(timeout);child.stdout.off('data',read);child.stderr.off('data',read);child.off('error',fail);child.off('exit',exit);error?reject(error):resolve(port);}
  function read(chunk){output=(output+chunk.toString()).slice(-4000);const match=/started successfully on port (\d+)/i.exec(output);if(match)done(null,Number(match[1]));}
  function fail(error){done(error);}
  function exit(code){done(Error('ChromeDriver exited: '+code+' '+output.slice(-300)));}
  child.stdout.on('data',read);child.stderr.on('data',read);child.once('error',fail);child.once('exit',exit);
 });
}
export async function runBrowserChecks(checks){
 const tmp=await mkdtemp(join(tmpdir(),'harrier-chrome-'));
 const preview=join(tmp,'preview'),downloads=join(tmp,'downloads');
 let server,driver,session,base;
 const requested=[];const captures=new Map();
 try{
  await buildPreview(preview);await mkdir(downloads);
  const files=new Set(await readdir(preview));
  server=createServer(async(req,res)=>{
   try{
    if(req.method!=='GET'){res.writeHead(405).end();return;}
    const name=req.url==='/'?'index.html':req.url?.slice(1);
    if(name==='favicon.ico'){res.writeHead(204).end();return;}
    if(!files.has(name)||name==='preview-manifest.json'){res.writeHead(404).end();return;}
    requested.push(name);
    const mime=MIME[Object.keys(MIME).find(k=>name.endsWith(k))];assert.ok(mime);
    res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(await readFile(join(preview,name)));
   }catch{res.writeHead(500).end();}
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const url='http://127.0.0.1:'+server.address().port+'/';
  // Let ChromeDriver select an ephemeral port; its default listener is local only.
  driver=spawn(process.env.CHROMEDRIVER_BIN||(process.env.CHROMEWEBDRIVER?join(process.env.CHROMEWEBDRIVER,'chromedriver'):'chromedriver'),['--port=0','--allowed-ips=127.0.0.1'],{stdio:['ignore','pipe','pipe'],env:{...process.env,HTTP_PROXY:'',HTTPS_PROXY:'',ALL_PROXY:'',http_proxy:'',https_proxy:'',all_proxy:'',NO_PROXY:'127.0.0.1,localhost',no_proxy:'127.0.0.1,localhost'}});
  let port=await driverPort(driver);base='http://127.0.0.1:'+port;
  driver.stdout.resume();driver.stderr.resume();
  async function cmd(method,path,body,limit=15000){
   const res=await fetch(base+path,{method,headers:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(limit)}).catch(error=>{throw Error('WebDriver '+method+' '+path+' failed after a limit of '+limit+' ms: '+error.message,{cause:error});});
   const json=await res.json();if(!res.ok||json.value?.error)throw Error('WebDriver '+method+' '+path+': '+String(json.value?.message||res.status).slice(0,900));return json.value;
  }
  const options={args:['--headless=new','--no-first-run','--disable-default-apps','--disable-background-networking','--disable-component-update','--disable-sync','--no-default-browser-check','--metrics-recording-only','--disable-extensions','--proxy-server=http://127.0.0.1:9','--proxy-bypass-list=127.0.0.1','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost','--user-data-dir='+join(tmp,'profile'),'--window-size=1280,900'],prefs:{'download.default_directory':downloads,'download.prompt_for_download':false,'download.directory_upgrade':true}};
  if(process.env.CHROME_BIN)options.binary=process.env.CHROME_BIN;
  const created=await cmd('POST','/session',{capabilities:{alwaysMatch:{browserName:'chrome',pageLoadStrategy:'normal','goog:chromeOptions':options,'goog:loggingPrefs':{browser:'ALL'}}}},60000); // Launching Chrome on a cold runner can take over 15 seconds.
  session=created.sessionId;assert.ok(session);
  const api=(method,path,body)=>cmd(method,'/session/'+session+path,body);
  await api('POST','/timeouts',{implicit:0,pageLoad:12000,script:10000});
  const evaluate=(script,...args)=>api('POST','/execute/sync',{script,args});
  const cdp=(cmd,params={})=>api('POST','/goog/cdp/execute',{cmd,params});
  const goto=()=>api('POST','/url',{url});
  const click=selector=>evaluate('const e=document.querySelector(arguments[0]); if(!e||e.disabled) throw new Error("Not actionable: "+arguments[0]); e.click();',selector);
  const set=(selector,value)=>evaluate('const e=document.querySelector(arguments[0]); if(!e) throw new Error("Missing "+arguments[0]); e.value=arguments[1]; e.dispatchEvent(new Event("input",{bubbles:true})); e.dispatchEvent(new Event("change",{bubbles:true}));',selector,String(value));
  const read=selector=>evaluate('return document.querySelector(arguments[0])?.textContent ?? null;',selector);
  const disabled=selector=>evaluate('return document.querySelector(arguments[0]).disabled;',selector);
  const hidden=selector=>evaluate('return document.querySelector(arguments[0]).hidden;',selector);
  const count=selector=>evaluate('return document.querySelectorAll(arguments[0]).length;',selector);
  const viewport=async(width,height,mobile=false)=>{
   await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
   await eventually(async()=>await evaluate('return window.innerWidth')===width,'viewport width');
  };
  const layout=async(width)=>{
   const l=await evaluate('return {width:innerWidth,document:document.documentElement.scrollWidth,body:document.body.scrollWidth};');
   assert.equal(l.width,width);assert.ok(l.document<=width+1&&l.body<=width+1,'Unexpected horizontal page overflow: '+JSON.stringify(l));
  };
  const keyboard=async(key)=>{
   // Real WebDriver key dispatch, not a synthetic DOM key event.
   await api('POST','/actions',{actions:[{type:'key',id:'keyboard',actions:[{type:'keyDown',value:key},{type:'keyUp',value:key}]}]});
   await api('DELETE','/actions');
  };
  const focus=selector=>evaluate('document.querySelector(arguments[0]).focus()',selector);
  const active=()=>evaluate('return document.activeElement?.id || document.activeElement?.getAttribute("href")');
  const download=async(selector,filename)=>{
   await cdp('Page.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});await click(selector);
   await eventually(async()=>{try{await readFile(join(downloads,filename));return true;}catch{return false;}},'download '+filename);
   // Remove it, or the next download with this name would read the old file.
   const text=await readFile(join(downloads,filename),'utf8');await rm(join(downloads,filename));return text;
  };
  const print=async(name)=>{
   const pdf=await api('POST','/print',{orientation:'portrait',background:false,shrinkToFit:true});
   const bytes=Buffer.from(pdf,'base64');assert.equal(bytes.subarray(0,5).toString(),'%PDF-');assert.ok(bytes.length>1000);if(name)captures.set(name+'.pdf',bytes);
  };
  const screenshot=async(name)=>{const data=await api('GET','/screenshot');const bytes=Buffer.from(data,'base64');assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.ok(bytes.length>1000);captures.set(name+'.png',bytes);};
  const localOnly=async()=>{
   const resources=await evaluate('return performance.getEntriesByType("resource").map(r=>r.name);');
   assert.ok(resources.every(x=>x.startsWith(url)||x.startsWith('blob:'+url.slice(0,-1))),JSON.stringify(resources));
   const logs=await api('POST','/log',{type:'browser'});
   const errors=logs.filter(x=>x.level==='SEVERE');
   assert.deepEqual(errors,[],'Browser console errors');
  };
  await viewport(1280,900);await goto();
  assert.ok((await evaluate('return document.title')).includes('Harrier'));
  await layout(1280);
  await checks({evaluate,click,set,read,disabled,hidden,count,viewport,layout,keyboard,focus,active,download,print,screenshot,cdp,goto,localOnly});
  await localOnly();assert.ok(requested.includes('index.html'));
  if(process.env.BROWSER_EVIDENCE_DIR){const out=process.env.BROWSER_EVIDENCE_DIR;await mkdir(out);for(const [name,bytes] of captures){assert.match(name,/^[a-z0-9-]+\.(png|pdf)$/);await writeFile(join(out,name),bytes,{flag:'wx'});}}
  console.log('Synthetic real-browser checks passed: '+created.capabilities.browserVersion);
 }finally{
  if(session&&base){
   try{await fetch(base+'/session/'+session,{method:'DELETE',signal:AbortSignal.timeout(5000)});}catch{}
  }
  if(driver?.pid&&driver.exitCode===null){
   driver.kill('SIGTERM');await Promise.race([once(driver,'exit').catch(()=>{}),pause(1500)]);if(driver.exitCode===null)driver.kill('SIGKILL');
  }
  if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
  await rm(tmp,{force:true,recursive:true});
 }
}
