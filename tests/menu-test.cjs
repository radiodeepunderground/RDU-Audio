// Offline regression for the script embedded in the portal. No credentials or external requests.
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const source = readFileSync(join(__dirname,'../plugin/workspace.html'),'utf8');
assert.doesNotMatch(source,/GetNotifications|Ouvrir RDU/);
const script = source.match(/<template id="rdu-workspace">[\s\S]+?<\/script>/)[0];

async function test(){
    const browser = await chromium.launch({
        ...(process.platform==='darwin'?{channel:'chrome'}:{}),
        headless:true,chromiumSandbox:true
    });
    try {
        const page = await browser.newPage({locale:'fr-FR',serviceWorkers:'block'});
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        const station = '/station/1?rdu=rack', rack = '/deep-diastema/station/1/rack';
        const referrers = [], actions=[];
        await page.route('**/*', route => {
            const req = route.request();
            const path=new URL(req.url()).pathname;
            if(path.endsWith('/slot'))return route.fulfill({json:{running:true,program:true,receiving:true}});
            if(path === rack){
                referrers.push(req.headers().referer);
                return route.fulfill({contentType:'text/html; charset=utf-8',body:'<input id="selector" value="Sillon">'});
            }
            return route.fulfill({contentType:'text/html; charset=utf-8',body:script+
                '<header class="navbar">A</header><nav></nav><main id="main"><div id="content">station</div></main>'});
        });
        await page.goto('https://fixture.invalid/dashboard');
        const menu = page.locator('[data-rdu-rack] a');
        const render = async (path, id, links) => {
            await page.evaluate(({path,id,links}) => {
                history.pushState({},'',path);
                const items = links.map(name => '<li><a href="/station/1/'+name+'">x</a></li>').join('');
                document.querySelector('nav').innerHTML = '<div id="'+id+'"><ul>'+items+'</ul></div>';
            }, {path,id,links});
        };
        const category = 'sidebar-submenu-broadcasting';
        const links = ['mounts','stereo_tool_config','restart'];
        for(const path of ['/dashboard','/station/10','/station/2/queue','/admin']){
            await render(path,category,links);
            assert.equal(await menu.count(),0);
        }
        for(const id of [category,category,'renamed']){
            await render('/station/1/mounts',id,links);
            assert.equal(await menu.count(),1);
            assert.equal(await menu.textContent(),'Traitement audio RDU');
            assert.equal(await menu.getAttribute('href'),station);
            assert.equal(await menu.getAttribute('rel'),'noopener');
            assert.equal(await menu.getAttribute('target'),null);
            assert.equal(await page.locator('li:nth-child(3) [href$="rdu=rack"]').count(),1);
            await page.evaluate(() => document.querySelector('[data-rdu-rack]').remove());
            assert.equal(await menu.count(),1);
        }
        await render('/station/1','unrelated',['mounts','logs']);
        assert.equal(await menu.count(),0);
        await render('/station/1',category,['mounts']);
        assert.equal(await menu.count(),1);
        await render(station,category,links);
        const frame = page.frameLocator('#rdu-console iframe');
        const field = frame.locator('#selector');
        await field.fill('Deep Diastema',{timeout:3500});
        assert.deepEqual(referrers,['https://fixture.invalid'+station]);
        assert.equal(await page.locator('#content').isVisible(),false);
        const toggle = page.locator('#rdu-console button');
        const switchLanguage = code => field.evaluate((node,detail)=>{
            localStorage.setItem('rdu.language',detail);
            window.frameElement.dispatchEvent(new CustomEvent('rdu-language',{detail}));
        },code);
        const version = page.locator('.rdu-bar .rdu-version');
        const expected = 'Lite · v' + readFileSync(join(__dirname,'../GUIDE.md'),'utf8').split('\n')[0].split(' · ')[1];
        const checkVersion = async () => {
            assert.equal(await version.textContent(),expected);
            assert.ok(await version.isVisible());
            assert.ok(await version.evaluate(el => el.getBoundingClientRect().right <= innerWidth));
        };
        await checkVersion();
        await switchLanguage('en');
        assert.equal(await menu.textContent(),'RDU audio processing');
        await checkVersion();
        assert.equal(await toggle.locator('span').textContent(),'Full screen');
        await toggle.click();
        await page.waitForFunction(()=>document.fullscreenElement?.id==='rdu-console',null,{timeout:3500});
        assert.equal(await toggle.locator('span').textContent(),'Exit full screen');
        await switchLanguage('fr');
        await checkVersion();
        assert.equal(await toggle.locator('span').textContent(),'Quitter le plein écran');
        await switchLanguage('en');
        await toggle.click();
        await page.waitForFunction(()=>!document.fullscreenElement);
        const initialSize = page.viewportSize();
        for (const width of [320, 390, 768]) {
            await page.setViewportSize({width,height:700});
            await checkVersion();
            assert.ok(await toggle.evaluate(el => el.getBoundingClientRect().right <= innerWidth));
        }
        await page.setViewportSize(initialSize);
        await page.evaluate(()=>Object.defineProperty(document,'fullscreenEnabled',{value:false}));
        await toggle.click();
        assert.equal(await page.locator('#rdu-console.expanded').count(),1);
        await field.press('Escape');
        assert.equal(await page.locator('#rdu-console.expanded').count(),0);
        await render(station,category,links);
        assert.equal(await field.inputValue(),'Deep Diastema');
        assert.equal(referrers.length,1);
        await page.setViewportSize({width:390,height:810});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
        await render('/station/1/logs',category,links);
        assert.equal(await page.locator('#rdu-console').count(),0);
        assert.equal(await page.locator('#content').isVisible(),true);
        await page.evaluate(()=>document.querySelector('header').remove());
        assert.equal(await menu.getAttribute('href'),rack);
        assert.equal(await menu.textContent(),'RDU audio processing');
        assert.deepEqual(errors,[]);
        console.log('OK · station, navigation, remontage Vue, lien unique, cible, repli, plein écran, retour, mobile et exclusions');
    } finally { await browser.close(); }
}
test().catch(error => {console.error(error);process.exitCode=1;});
