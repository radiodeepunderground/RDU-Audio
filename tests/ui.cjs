'use strict';
// All requests are intercepted. The browser uses actual rendered PHP pages,
// real banks and the DSP test host. No station or audio file is contacted.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const client=require('./client.cjs')();
const {call,ok}=client;
const origin='https://studio.invalid',base='/deep-diastema/station/1';
const read=f=>fs.readFileSync('plugin/'+f,'utf8');
const ports=JSON.parse(read('ports.json'));
const audio=execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','anoisesrc=seed=42:duration=15:sample_rate=44100:amplitude=0.07[a];anoisesrc=seed=17:duration=15:sample_rate=44100:amplitude=0.035[b];[a][b]amerge=inputs=2',
    '-ac','2','-codec:a','libmp3lame','-b:a','192k','-f','mp3','pipe:1']);
async function main(){
    const browser=await chromium.launch({...(process.platform==='darwin'?{channel:'chrome'}:{}),headless:true,
        chromiumSandbox:true,args:['--mute-audio','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND']});
    const errors=[];
    try {
        const page=await browser.newPage({locale:'fr-FR',viewport:{width:1440,height:950},serviceWorkers:'block'});
        page.setDefaultTimeout(5000);
        page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
        let failBank=false,audioRequests=0,adjustments=0,denied=false;
        await page.route('**/*',async r=>{
            const req=r.request(),url=new URL(req.url());
            if(url.origin!==origin)return r.abort();
            if(url.pathname==='/station/1')return r.fulfill({contentType:'text/html; charset=utf-8',
                body:read('workspace.html')+'<header class="navbar">Studio</header><nav id="sidebar-submenu-broadcasting"><ul></ul></nav><main id="main"></main>'});
            if(url.pathname==='/listen/test/test.mp3'){
                audioRequests++;
                return r.fulfill({contentType:'audio/mpeg',body:audio});
            }
            if(!url.pathname.startsWith(base))return r.abort();
            const name=url.pathname===base?'deep':url.pathname.slice(base.length+1);
            if(name==='rack'||name==='deep'){
                const [body,policy]=await ok(name);
                return r.fulfill({body,contentType:'text/html; charset=utf-8',headers:{'Content-Security-Policy':policy}});
            }
            if(failBank && name==='bank')return r.fulfill({status:503,json:{status:'busy'}});
            if(denied)return r.fulfill({status:403,body:''});
            const post=req.method()==='POST';
            if(name==='adjust' && post)adjustments++;
            if(post)assert.equal(req.headers()['x-deep-csrf'],'fixture');
            else assert.equal(req.headers()['x-deep-view'],'1');
            const [status,json]=await call(name,post?req.postDataJSON():null);
            if(status!==200)console.log(name,status,json);
            await r.fulfill({status,json});
        });
        await page.goto(origin+'/station/1?rdu=rack');
        const rack=page.frameLocator('#rdu-console iframe'),deep=rack.frameLocator('#deepFrame');
        const ui=id=>rack.locator('#'+id);
        const assertSlot=async name=>assert.equal((await ok('slot')).selected,name);
        await ui('selector:enabled').waitFor();
        const brand=rack.getByRole('heading',{name:'RDU · RESONANCE DYNAMICS UNIT',exact:true});
        await brand.locator('svg').waitFor();
        assert.equal(await brand.locator('span').innerText(), 'RESONANCE\nDYNAMICS UNIT');
        assert.deepEqual(await rack.locator('#selector option').allTextContents(),['Sillon 89','Deep Diastema','Sans traitement']);
        assert.equal(audioRequests,0);
        if((await ok('slot')).selected!=='empty')throw Error('Use a fresh test root');
        await require('./preset-files.cjs')(page,rack,ok);
        await ui('review').click();await ui('cancel').click();await assertSlot('empty');
        const switchTo=async target=>{
            await ui('review').click();
            await ui('confirm[open]').waitFor();
            assert.ok(await ui('apply').isDisabled());
            if(target==='deep'){
                const frame=(await ok('snapshot')).stored;
                assert.ok(await ui('deepSummary').isVisible());
                const text=await ui('deepSummary').innerText();
                assert.ok(text.includes(frame[3].toFixed(2)+' dB'));
                assert.ok(frame[12]?text.includes(frame[13].toFixed(2)+' dBTP'):/OFF|DÉSACTIVÉ/.test(text));
            }
            await ui('agree').check();
            await ui('apply').click();
            await ui('selector:enabled').waitFor();
            await assertSlot(target);
        };
        await switchTo('sillon');
        const initial=await ok('slot');
        const panel=rack.locator('#face canvas');
        await panel.waitFor();
        if(process.env.RDU_PREVIEW)await page.locator('#rdu-console iframe').screenshot({path:'build/rdu-rack.png'});
        const gr=await panel.getAttribute('aria-label');
        assert.equal((gr.match(/GR [0-9]+,\d dB/g)||[]).length,4,gr);
        const knobs=initial.specs.sillon;
        for(const [i,[key,,lo,hi]] of knobs.entries()){
            const el=ui('ctl-'+key);
            const before=await ok('slot');
            const response=page.waitForResponse(r=>r.url().endsWith('/slot')&&r.request().method()==='POST');
            if(hi===1)await el.click();
            else await el.press(before.values[i]>=hi?'ArrowDown':'ArrowUp');
            const ack=await (await response).json();
            assert.equal(ack.revision,before.revision+2,key);
            assert.notEqual(ack.values[i],before.values[i],key);
            await ui('selector:enabled').waitFor();
        }
        for(const expected of [true,false]){
            await ui('ctl-bypass').click();
            await ui('selector:enabled').waitFor();
            assert.equal((await ok('slot')).bypass,expected);
            if(expected)assert.equal(((await panel.getAttribute('aria-label')).match(/GR —/g)||[]).length,4);
        }
        console.log('PASS Sillon 17/17 + bypass via browser → PHP → DSP');
        await ui('presets').selectOption('factory');
        await ui('selector:enabled').waitFor();
        await ui('vuOnly').click();
        await rack.locator('#sound').filter({hasText:/dBFS/}).waitFor();
        await ui('sound').filter({hasText:/GR/}).waitFor();
        await panel.evaluate(el=>{
            if(!/GR [0-9]/.test(el.getAttribute('aria-label')))throw Error('Missing aligned Sillon reductions');
        });
        for(const code of ['en','fr']){
            await ui('language').selectOption(code);
            const peaks=await rack.locator('.channel span').allTextContents();
            assert.ok(peaks.length===2 && peaks.every(v=>(code==='fr'?/\d,\d$/:/\d\.\d$/).test(v)),peaks);
            assert.match((await rack.locator('#presets option[value="program-1"]').textContent()),code==='fr'?/Étude/:/Study/);
        }
        const beforeSwitch=await ui('audio').evaluate(a=>a.currentTime);
        await ui('audio').evaluate(a=>{
            window.monitorStops=0;
            a.addEventListener('emptied',()=>window.monitorStops++);
        });
        await ui('selector').selectOption('deep');
        await assertSlot('sillon');
        const warmth=deep.locator('[data-key="warmth_pct"] .dial');
        const clarity=deep.locator('[data-key="clarity_pct"] .dial');
        const editable=deep.locator('[data-key="warmth_pct"] [role=slider]');
        await deep.locator('body[data-deep=disabled]').waitFor();
        assert.ok(await deep.locator('#liveBypass').isDisabled());
        const modules=deep.locator('#modules button');
        const moduleButton=name=>deep.locator('#modules button[data-module="'+name+'"]');
        const lockedChain=async()=>assert.equal(await deep.locator('#modules button:disabled').count(),6);
        await lockedChain();
        assert.equal(await editable.count(),0);
        const lockMessage=deep.locator('#dialLock');
        const assertLocks=async (message)=>{
            assert.equal(await deep.locator('#controls').getAttribute('aria-disabled'),'true');
            assert.match(await lockMessage.innerText(),message);
            const dials=deep.locator('#controls .dial');
            assert.ok(await dials.count()>0);
            assert.equal(await dials.locator('svg:visible').count(),await dials.count());
            assert.equal(await deep.locator('#controls [tabindex]').count(),0);
            assert.equal(await dials.first().evaluate(el=>getComputedStyle(el).cursor),'not-allowed');
        };
        const assertUnlocked=async()=>{
            assert.equal(await deep.locator('#controls').getAttribute('aria-disabled'),'false');
            assert.ok(await lockMessage.isHidden());
            assert.equal(await deep.locator('.dial svg').count(),0);
        };
        await assertLocks(/Cadrans verrouillés.*Activer/);
        const lockedCount=adjustments;
        await warmth.click();
        await clarity.dblclick();
        await deep.locator('#expert').click();
        await ui('language').selectOption('en');
        await assertLocks(/Dials locked.*Activate/);
        await ui('language').selectOption('fr');
        await deep.locator('#smart').click();
        assert.equal(adjustments,lockedCount);
        await assertSlot('sillon');
        await switchTo('deep');
        await rack.locator('#sound').filter({hasText:/dBFS/}).waitFor();
        const monitor=await ui('audio').evaluate(a=>[a.currentTime,a.paused,window.monitorStops]);
        assert.ok(monitor[0]>beforeSwitch && !monitor[1] && monitor[2]===0);
        assert.equal(audioRequests,1);
        await deep.locator('#metricState').filter({hasText:/MP3/}).waitFor();
        await deep.locator('.meters.decoded').waitFor();
        assert.equal(await deep.locator('#val_compGr').textContent(),'—');
        await deep.locator('#val_compGr').filter({hasText:/[0-9]/}).waitFor();
        const sample=await deep.locator('#spectrum').evaluate(()=>new Promise((resolve,reject)=>{
            let first,frames=0;
            const timer=setTimeout(()=>reject(Error('Missing monitor frames')),4000);
            function receive({detail:d}){
                if(!d)return;
                if(++frames===1){first=d.fft[60];return}
                if(first===d.fft[60] || !Number.isFinite(d.corr))return;
                clearTimeout(timer);
                document.removeEventListener('rdu-monitor',receive);
                const levels=Array.from(document.querySelectorAll('.fill'),el=>parseFloat(el.style.height));
                const expected=d.peaks.map(v=>100*Math.max(0,Math.min(1,1+20*Math.log10(v)/48)));
                const aligned=d.sync?.values;
                const correct=levels.length===2 && levels.every((v,i)=>Math.abs(v-expected[i])<.001)
                    && aligned && document.querySelector('#val_compGr').textContent===aligned.compGr.toFixed(1).replace('.',',')
                    && document.querySelector('#val_gr').textContent===aligned.gr.toFixed(1).replace('.',',');
                resolve([d.fft.length,d.scope.length,d.scope.some(v=>v>0),Math.abs(d.corr)<.5,correct]);
            }
            document.addEventListener('rdu-monitor',receive);
        }));
        assert.deepEqual(sample,[96,1681,true,true,true]);
        assert.equal(await ui('vuOnly').getAttribute('aria-pressed'),'true');
        await ui('vuOnly').click();
        await deep.locator('#metricState').filter({hasText:/DSP/}).waitFor();
        assert.equal(audioRequests,1);
        assert.equal(await deep.locator('.meters.decoded').count(),0);
        console.log('PASS single MP3, decoded peaks, delayed Sillon/Deep GR and DSP fallback');
        await editable.waitFor();
        assert.ok(await deep.locator('#liveBypass').isEnabled());
        assert.equal(adjustments,0);
        for (const id of ['val_compGr','val_gr']) {
            const meter=deep.locator('#'+id);
            await meter.filter({hasText:/^\d+,\d$/}).waitFor();
            assert.ok(await meter.isVisible());
        }
        const initialDeep=await ok('snapshot');
        const stages={
            INPUT:[2], TONE:[6,7,8,9,15,16,23], SPACE:[0,1,4,10],
            DYNAMICS:[11,21,22,24,27,28,34], LIMITER:[12], RESTORE:[29]
        };
        const frenchNames=['ENTRÉE','TONALITÉ','ESPACE','DYNAMIQUE','LIMITEUR','RESTAURATION'];
        assert.deepEqual(await modules.allTextContents(),frenchNames);
        assert.equal(await moduleButton('TONE').getAttribute('title'),'Désactiver TONALITÉ');
        assert.equal(await deep.locator('[data-tip=lim]').getAttribute('title'),'Limiteur · réduction de gain');
        assert.match(await deep.locator('.pair b').first().textContent(),/^G /);
        assert.match(await deep.locator('#val_compGr').textContent(),/^\d+,\d$/);
        const neutral=JSON.parse(read('factory.json')).Neutral;
        const apply=async(action,expected)=>{
            const response=page.waitForResponse(r=>r.url().endsWith('/adjust'));
            await action();
            const ack=await (await response).json();
            assert.deepEqual(ack.values,expected);
            await deep.locator('#feedback[data-tone=ok]').waitFor();
            assert.deepEqual((await ok('snapshot')).values,expected);
        };
        const original=initialDeep.values;
        const off=(values,ids)=>values.map((v,i)=>ids.includes(i)?neutral[i]:v);
        for(const [name,ids] of Object.entries(stages)){
            const button=moduleButton(name);
            const enabled=name!=='RESTORE';
            const expected=off(original,ids);
            if(!enabled)expected[29]=1;
            assert.equal(await button.getAttribute('aria-pressed'),String(enabled));
            await apply(()=>button.click(),expected);
            assert.equal(await button.getAttribute('aria-pressed'),String(!enabled));
            await apply(()=>button.press('Space'),original);
            assert.equal(await button.getAttribute('aria-pressed'),String(enabled));
        }
        const noTone=off(original,stages.TONE);
        const noSpace=off(original,stages.SPACE);
        await apply(()=>moduleButton('TONE').click(),noTone);
        await apply(()=>moduleButton('SPACE').click(),off(noTone,stages.SPACE));
        await deep.locator('#expert').click();
        await ui('language').selectOption('en');
        assert.deepEqual(await modules.allTextContents(),Object.keys(stages));
        assert.equal(await moduleButton('TONE').getAttribute('title'),'Enable TONE');
        assert.equal(await deep.locator('[data-tip=lim]').getAttribute('title'),'Limiter · gain reduction');
        assert.match(await deep.locator('[data-tip=comp]').getAttribute('title'),/maximum gain reduction/);
        assert.equal(await deep.locator('[data-tip=tp]').getAttribute('title'),'DSP · before encoding');
        assert.match(await deep.locator('.pair b').first().textContent(),/^L /);
        await apply(()=>moduleButton('TONE').click(),noSpace);
        await ui('language').selectOption('fr');
        await deep.locator('#smart').click();
        await apply(()=>deep.locator('#liveBypass').click(),noSpace.map((v,i)=>i===5?1:v));
        await lockedChain();
        await apply(()=>deep.locator('#liveBypass').click(),noSpace);
        await apply(()=>moduleButton('SPACE').click(),original);
        await apply(()=>moduleButton('TONE').click(),noTone);
        await apply(()=>warmth.press('ArrowUp'),original.map((v,i)=>i===9?1:v));
        assert.equal(await moduleButton('TONE').getAttribute('aria-pressed'),'true');
        await apply(()=>moduleButton('TONE').click(),noTone);
        await apply(()=>deep.locator('#restoreLive').click(),original);
        assert.equal(await moduleButton('TONE').getAttribute('aria-pressed'),'true');
        await apply(()=>moduleButton('SPACE').click(),noSpace);
        await deep.locator('#arm').click();
        await lockedChain();
        await deep.locator('#arm').click();
        assert.ok(await deep.locator('#restoreLive').isDisabled());
        await apply(()=>moduleButton('SPACE').click(),original);
        await apply(()=>deep.locator('#restoreLive').click(),noSpace);
        assert.equal(await moduleButton('SPACE').getAttribute('aria-pressed'),'false');
        await apply(()=>moduleButton('SPACE').click(),original);
        await deep.locator('#arm').click();
        await deep.locator('#arm').click();
        if(process.env.RDU_CHAIN_PREVIEW)await deep.locator('#chain').screenshot({path:'build/deep-chain.png'});
        console.log('PASS Deep chain 6/6, keyboard, independent recalls, Smart/Expert, FR/EN, bypass, dial and reset');
        for(const [dial,i] of [[warmth,9],[clarity,23]]){
            const response=page.waitForResponse(r=>r.url().endsWith('/adjust'));
            await dial.press(initialDeep.values[i]<100?'ArrowUp':'ArrowDown');
            assert.notEqual((await (await response).json()).values[i],initialDeep.values[i]);
            await deep.locator('#feedback[data-tone=ok]').waitFor();
        }
        await deep.locator('#restoreLive').click();
        await deep.locator('#feedback[data-tone=ok]').waitFor();
        assert.deepEqual((await ok('snapshot')).values,initialDeep.values);
        await assertUnlocked();
        const arm=deep.locator('#arm');
        await arm.click();
        await assertLocks(/Cadrans verrouillés.*Déverrouiller/);
        await page.waitForResponse(r=>r.url().endsWith('/snapshot'));
        await lockedChain();
        assert.equal(await editable.count(),0);
        assert.ok(await deep.locator('#liveBypass').isDisabled());
        await arm.click();
        await editable.waitFor();
        await assertUnlocked();
        const snapshot=await ok('snapshot');
        const other={session:snapshot.session,revision:snapshot.revision,values:[...snapshot.values]};
        other.values[9]+=other.values[9]<100?1:-1;
        await ok('adjust',other);
        await deep.locator('#feedback[data-tone=warning]').waitFor();
        await lockedChain();
        await page.waitForResponse(r=>r.url().endsWith('/snapshot'));
        assert.equal(await editable.count(),0);
        assert.ok(await deep.locator('#liveBypass').isDisabled());
        await arm.click();
        await editable.waitFor();
        console.log('PASS Deep preview, immediate warmth and clarity, restore, manual and conflict locks');
        await deep.locator('#expert').click();
        const seen=new Set();
        for(const button of await deep.locator('#tabs button').all()){
            await button.click();
            for(const ctl of await deep.locator('#controls .control').all()){
                const key=await ctl.getAttribute('data-key');
                if(seen.has(key))continue;
                const i=ports.findIndex(p=>p[0]===key);
                assert.ok(i>=0,key);
                const before=await ok('snapshot');
                const response=page.waitForResponse(r=>r.url().endsWith('/adjust'),{timeout:5000});
                const knob=ctl.locator('.dial');
                if(ports[i][2]===1)await knob.click();
                else await knob.press(before.values[i]>=ports[i][2]?'ArrowDown':'ArrowUp');
                const ack=await (await response).json();
                assert.equal(Number(ack.revision),Number(before.revision)+1,key);
                assert.notEqual(ack.values[i],before.values[i],key);
                seen.add(key);
                await deep.locator('#feedback[data-tone=ok]').waitFor();
            }
        }
        for(const flag of [1,0]){
            const response=page.waitForResponse(r=>r.url().endsWith('/adjust'));
            await deep.locator('#liveBypass').click();
            assert.equal((await (await response).json()).values[5],flag);
            await deep.locator('#feedback[data-tone=ok]').waitFor();
        }
        seen.add('bypass');
        assert.equal(seen.size,35);
        console.log('PASS Deep 35/35 via browser → PHP → DSP');
        await deep.locator('#restoreLive').click();
        await deep.locator('#feedback[data-tone=ok]').waitFor();
        await ui('language').selectOption('en');
        assert.equal(await deep.locator('html').getAttribute('lang'),'en');
        const beforeLanguage=await ok('snapshot'),adjustmentCount=adjustments;
        const library=deep.locator('#library');
        for(const lang of ['fr','en']){
          await ui('language').selectOption(lang);
          await deep.locator('#libraryBtn').click();
          await deep.locator('#leaveBank:enabled').waitFor();
          assert.match(await library.innerText(),lang==='fr'?/USINE/:/FACTORY/);
          await deep.locator('#leaveBank').click();
          await ui('language').selectOption(lang==='fr'?'en':'fr');
          failBank=true;
          await deep.locator('#libraryBtn').click();
          await deep.locator('#bankMessage').filter({hasText:lang==='fr'?/Unconfirmed/:/Résultat incertain/}).waitFor();
          assert.ok(await deep.locator('.libGrid').isHidden());
          failBank=false;
          await deep.locator('#reloadBank').click();
          await deep.locator('#leaveBank:enabled').waitFor();
          assert.match(await library.innerText(),lang==='fr'?/FACTORY/:/USINE/);
          await deep.locator('#leaveBank').click();
        }
        assert.equal(adjustments,adjustmentCount);
        assert.deepEqual((await ok('snapshot')).values,beforeLanguage.values);
        for(const lang of ['fr','en']){
          await ui('language').selectOption(lang);
          assert.deepEqual(await modules.allTextContents(),lang==='fr'?frenchNames:Object.keys(stages));
          for(const width of [320,390,768,1400]){
            await page.setViewportSize({width,height:920});
            assert.ok(await modules.evaluateAll(buttons=>buttons.length===6 && buttons.every(button=>{
                const r=button.getBoundingClientRect();
                return r.left>=0 && r.right<=innerWidth && r.height>0 && button.scrollWidth<=button.clientWidth;
            })), 'Deep chain width '+width+' '+lang);
          }
        }
        await page.getByRole('button',{name:'Full screen',exact:true}).click();
        await page.getByRole('button',{name:'Exit full screen'}).click();
        assert.equal(await ui('selector').inputValue(),'deep');
        await ui('selector').selectOption('sillon');
        for(const width of [1920,1280,1024,768,390]){
            await page.setViewportSize({width,height:860});
            await ui('ctl-body_pct').waitFor();
            assert.ok(await brand.locator('svg').isVisible());
            if(process.env.RDU_PREVIEW && width===390)await page.locator('#rdu-console iframe').screenshot({path:'build/rdu-mobile.png'});
            assert.ok(await ui('selector').evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'width '+width);
        }
        await page.setViewportSize({width:1400,height:920});
        await ui('selector').selectOption('empty');
        await switchTo('empty');
        await ui('selector').selectOption('deep');
        await deep.locator('body[data-deep=disabled]').waitFor();
        await switchTo('deep');
        await editable.waitFor();
        await switchTo('empty');
        await deep.locator('body[data-deep=disabled]').waitFor();
        assert.equal(await editable.count(),0);
        await assertSlot('empty');
        await assertLocks(/Dials locked.*Activate/);
        console.log('PASS Deep reactivation and read-only state after deactivation');
        denied=true;
        await ui('reload').click();
        await rack.locator('#active').filter({hasText:/Session ended/}).waitFor();
        assert.ok(await ui('listen').isDisabled());
        assert.deepEqual(errors,[]);
        console.log('PASS synthetic MP3 monitor, preview/cancel, FR/EN, fullscreen, five widths, dry path, session loss');
    } finally {await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>client.close());
