const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');

process.chdir(__dirname+'/..');
const [body,policy]=JSON.parse(execFileSync('php',['-r',String.raw`namespace Plugin\DeepDiastema;
class Binding {const STREAM='/listen/test/test.mp3';}
require 'plugin/Page.php'; require 'plugin/AutoDJ.php';
echo json_encode([...Page::render('rack','fixture',false,'test')]);`]));
(async()=>{
 const browser=await chromium.launch({...(process.platform==='darwin'?{channel:'chrome'}:{}),headless:true,chromiumSandbox:true,args:['--mute-audio','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND']});
 try{
 const page=await browser.newPage({locale:"fr-FR",viewport:{width:1140,height:690},serviceWorkers:'block',offline:true});
 page.setDefaultTimeout(5000);
 const errors=[];
 let calls=0,mode='available';
 const origin='https://studio.invalid';
 const endpoint='https://api.github.com/repos/radiodeepunderground/RDU-Audio/releases?per_page=30';
 const tag=n=>'v0.1.0-beta.1-installer.'+n;
 const release=n=>({tag_name:tag(n),draft:false,prerelease:true,published_at:'2026-01-01T00:00:00Z'});
 await page.context().addCookies([{url:'https://api.github.com/',name:'unused',value:'fixture',sameSite:'None',secure:true}]);
 page.on('pageerror',err=>errors.push(err.message));
 await page.route('**/*',async r=>{
    const req=r.request(),url=new URL(req.url());
    if(req.url()===endpoint){
       calls++;
       const headers=await req.allHeaders();
       for(const key of ['cookie','authorization','referer','x-deep-view','x-deep-csrf'])if(key in headers)errors.push(key);
       if(req.method()!=='GET'||req.postData())errors.push('unexpected request');
       if(mode==='offline')return r.abort();
       const feeds={available:[release(9),release(15),release(14),{...release(25),draft:true},
           {...release(21),published_at:null},release('30/other'),release('99-perf.1')],
           same:[release(13),release(9)],bad:[null,{}]};
       return r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:feeds[mode]});
    }
    if(url.origin!==origin){errors.push('unexpected host');return r.abort()}
    if(url.pathname==='/rack')return r.fulfill({body,contentType:'text/html; charset=utf-8',headers:{'Content-Security-Policy':policy}});
    if(url.pathname==='/slot' && req.method()==='GET')return r.fulfill({status:409,json:{status:'autodj_locked',reason:'native'}});
    return r.abort();
 });
 await page.goto(origin+'/rack');
 await page.locator('#autodjLock').waitFor();
 const link=page.locator('#releaseLink');
 const open=()=>page.click('#updates summary');
 const click=()=>page.click('#checkUpdates');
 await open();
 assert.equal(calls,0);
 assert.equal(await page.isChecked('#autoUpdates'),false);
 assert.equal(await page.textContent('#installedVersion'),'Lite · '+tag(13));
 await click();
 await link.waitFor();
 assert.equal(await link.getAttribute('href'),'https://github.com/radiodeepunderground/RDU-Audio/releases/tag/'+tag(15));
 assert.match(await link.innerText(),/Nouvelle version/);
 await page.selectOption('#language','en');
 assert.match(await link.innerText(),/New version/);
 mode='same';await click();
 await page.getByText('No newer version found.').waitFor();
 assert.ok(await link.isHidden());
 for(mode of ['bad','offline']){
    await click();
    await page.getByText(/Check unavailable/).waitFor();
    assert.ok(await link.isHidden());
 }
 mode='available';
 await page.check('#autoUpdates');
 await link.waitFor();
 assert.equal(calls,5);
 await page.reload();await link.waitFor();
 assert.equal(calls,5);
 await page.evaluate(()=>localStorage.removeItem('rdu.lite.releases.cache'));
 await page.reload();await link.waitFor();
 assert.equal(calls,6);
 await open();await page.uncheck('#autoUpdates');
 await page.reload();await page.locator('#autodjLock').waitFor();
 assert.equal(calls,6);
 assert.ok(await link.isHidden());
 assert.deepEqual(errors,[]);
 console.log('PASS optional checks, beta order, exact release, invalid data, offline, EN/FR, cache, revocation and no credentials');
 } finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
