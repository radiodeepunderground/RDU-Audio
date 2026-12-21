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
 let locked="native";
 page.on('pageerror',err=>errors.push(err.message));
 await page.route('**/*',r=>{
   const url=new URL(r.request().url());
   if(url.origin!=='https://studio.invalid')return r.abort();
   if(url.pathname==='/rack')return r.fulfill({body,contentType:'text/html; charset=utf-8',headers:{'Content-Security-Policy':policy}});
   if(url.pathname==='/slot')return locked?r.fulfill({status:409,json:{status:'autodj_locked',reason:locked}}):
    r.fulfill({status:200,json:{selected:'empty',running:true,available:{sillon:true,deep:true},specs:{sillon:[]},banks:{},programs:{sillon:[]},bypass:false}});
   return r.abort();
 });
 await page.goto('https://studio.invalid/rack');
 await page.locator('#autodjLock').waitFor();
 assert.match(await page.textContent('#autodjLock'),/Aucun/);
 assert.equal(await page.textContent('#active'),'RDU Audio OFF');
 assert.equal(await page.isVisible('#review'),false);
 assert.equal(await page.isDisabled('#selector'),true);
 await page.selectOption('#language','en');
 assert.equal(await page.textContent('#active'),'RDU Audio OFF');
 assert.match(await page.textContent('#autodjLock'),/None/);
 locked='pending';
 await page.click('#reload');
 await page.getByText(/Apply pending changes/).waitFor();
 assert.equal(await page.textContent('#active'),'Locked');
 locked=false;
 await page.click('#reload');
 await page.locator('#autodjLock').waitFor({state:'hidden'});
 assert.equal(await page.isDisabled('#selector'),false);
 locked="native";
 await page.locator('#autodjLock').waitFor();
 assert.equal(await page.isVisible('#review'),false);
 assert.deepEqual(errors,[]);
 console.log('Offline rack: OFF in French and English, refresh, automatic lock on poll OK');
 } finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
