const { chromium } = require(process.env.PGC_PLAYWRIGHT || 'playwright');
const path = require('path');
const fs = require('fs');
const assert = require('assert/strict');
const root = path.resolve(__dirname, '..');
const file = 'file://' + path.join(root, 'dist/The_Parallel_Group_Chat.html');
const data = JSON.parse(fs.readFileSync(path.join(root, 'src/story.json'), 'utf8'));
const expected = {
  WW: {WW:[1,'A'], UW:[2,'C'], WU:[3,'B'], UU:[4,'D']},
  WU: {WU:[5,'B'], UU:[6,'D'], WW:[7,'A'], UW:[8,'C']},
  UW: {UW:[9,'C'], WW:[10,'A'], UU:[11,'D'], WU:[12,'B']},
  UU: {UU:[13,'D'], WU:[14,'B'], UW:[15,'C'], WW:[16,'A']}
};
(async()=>{
  const browser = await chromium.launch({executablePath:process.env.PGC_CHROMIUM || undefined,headless:true,args:['--no-sandbox']});
  const page = await browser.newPage({viewport:{width:1365,height:1000}});
  const errors=[]; const network=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(!r.url().startsWith('file:'))network.push(r.url());});
  async function click(action){await page.locator('[data-action="'+action+'"]').first().click();}
  async function snap(){return page.evaluate(()=>window.PGC.snapshot());}
  async function begin(){await page.goto(file);await click('begin');}
  async function choose(pair){await page.locator('input[name="noah"][value="'+pair[0]+'"]').check();await page.locator('input[name="lea"][value="'+pair[1]+'"]').check();await page.locator('button[type="submit"]').click();}
  async function cafe(initial){await begin();await choose(initial);await click('cafeteria');}
  let routeChecks=0;
  for(const initial of ['WW','WU','UW','UU']){
    for(const final of ['WW','WU','UW','UU']){
      await cafe(initial);
      for(const [who,i] of [['noah',0],['lea',1]]){
        for(const v of ['W','U']){
          const label=await page.locator('input[name="'+who+'"][value="'+v+'"]').locator('..').innerText();
          assert.equal(label,data.choices.cafeteria[who][initial[i]+v]);
        }
      }
      await choose(final);
      let s=await snap(); const e=expected[initial][final];
      assert.equal(s.route,e[0]);assert.equal(s.ending,e[1]);
      assert.deepEqual(s.changes,{noah:Number(initial[0]!==final[0]),lea:Number(initial[1]!==final[1])});
      assert.equal(s.scene,'route');
      await click('ending');
      assert.equal(await page.locator('h1').innerText(),data.endings[e[1]].title);
      assert.equal((await snap()).scene,'ending');
      assert.equal(await page.locator('.menu-grid button').count(),4);
      routeChecks++;
    }
  }
  await begin();
  await page.locator('button[type="submit"]').click();
  assert.equal(await page.locator('#form-error').isVisible(),true);
  await page.locator('input[name="noah"][value="W"]').check();
  assert.equal((await snap()).initial.noah,null);
  await page.locator('button[type="submit"]').click();
  assert.equal((await snap()).scene,'library');
  // Stop has priority in either question, even with an answer in the other one.
  let stopChecks=0;
  for(const stage of ['library','cafeteria'])for(const who of ['noah','lea'])for(const otherChosen of [false,true]){
    if(stage==='library')await begin();else await cafe('WU');
    if(otherChosen)await page.locator('input[name="'+(who==='noah'?'lea':'noah')+'"][value="W"]').check();
    await page.locator('input[name="'+who+'"][value="STOP"]').check();
    const s=await snap();assert.equal(s.scene,'stopped');assert.equal(s.ending,null);assert.equal(s.route,null);
    assert.equal(await page.locator('button,input,summary').count(),0);stopChecks++;
  }
  for(const target of ['start','library','bridge','cafeteria','route','ending','discussion']){
    await page.goto(file);
    if(target!=='start')await click('begin');
    if(['bridge','cafeteria','route','ending','discussion'].includes(target))await choose('WW');
    if(['cafeteria','route','ending','discussion'].includes(target))await click('cafeteria');
    if(['route','ending','discussion'].includes(target))await choose('WW');
    if(['ending','discussion'].includes(target))await click('ending');
    if(target==='discussion')await click('discuss');
    await click('stop');assert.equal((await snap()).scene,'stopped');assert.equal(await page.locator('button,input,summary').count(),0);stopChecks++;
  }
  await cafe('WU');await choose('UW');await click('ending');
  await click('replay');let s=await snap();
  assert.equal(s.scene,'cafeteria');assert.deepEqual(s.initial,{noah:'W',lea:'U'});
  assert.deepEqual(s.final,{noah:null,lea:null});assert.deepEqual(s.changes,{noah:0,lea:0});
  assert.equal(s.route,null);assert.equal(s.ending,null);assert.equal(await page.locator('input:checked').count(),0);
  await choose('WW');await click('ending');await click('discuss');
  assert.equal(await page.locator('.compare section').count(),2);
  assert.equal(await page.locator('.discussion-list li').count(),6);
  const history=await page.evaluate(()=>PGC.getSession());assert.equal(history.previous.ending,'C');assert.equal(history.current.ending,'A');
  await click('ending');assert.deepEqual(await page.evaluate(()=>PGC.getSession()),history);
  await click('restart');s=await snap();assert.deepEqual(s.initial,{noah:null,lea:null});assert.equal(s.route,null);
  // Screenshots and narrow-screen overflow checks.
  await page.goto(file);await page.screenshot({path:path.join(root,'qa/start-desktop.png'),fullPage:true});
  await click('begin');await page.screenshot({path:path.join(root,'qa/library-desktop.png'),fullPage:true});
  await choose('WW');await click('cafeteria');await page.screenshot({path:path.join(root,'qa/cafeteria-desktop.png'),fullPage:true});
  await choose('UU');await click('ending');await page.screenshot({path:path.join(root,'qa/ending-desktop.png'),fullPage:true});
  await page.setViewportSize({width:390,height:844});
  await begin();await page.screenshot({path:path.join(root,'qa/library-mobile.png'),fullPage:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await choose('UU');await click('cafeteria');await page.screenshot({path:path.join(root,'qa/cafeteria-mobile.png'),fullPage:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await choose('UW');await click('ending');await click('discuss');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  // Twine archive structure and passage targets.
  assert.equal(await page.locator('tw-passagedata').count(),29);
  assert.equal(await page.locator('tw-storydata').getAttribute('format'),'SugarCube');
  const passages=await page.locator('tw-passagedata').evaluateAll(els=>els.map(e=>({name:e.getAttribute('name'),text:e.textContent})));
  const names=new Set(passages.map(p=>p.name));
  for(const p of passages)for(const match of p.text.matchAll(/\[\[(.*?)\]\]/g))assert.ok(names.has(match[1]),'Missing passage '+match[1]);
  assert.equal(names.has('Route 16'),true);assert.equal(passages.find(p=>p.name==='Stopped').text.trim(),'<<pgc "stopped">>');
  // Exercise the SugarCube macro adapter with a host implementing its public API.
  const adapter=await browser.newPage();adapter.on('pageerror',e=>errors.push(e.message));
  await adapter.goto('about:blank');
  await adapter.evaluate(({story,passages})=>{
    window.PGC_STORY=story;window.State={variables:{}};window.Config={history:{}};window.setup={};
    window.registered={};window.Macro={add:(name,handler)=>registered[name]=handler};
    window.Engine={play(name){
      const p=passages.find(p=>p.name===name);const args=p.text.match(/<<pgc "(.*?)"(?: (?:"(.*?)"|(\d+)))?>>/);
      State.variables=JSON.parse(JSON.stringify(State.variables));
      document.body.replaceChildren();registered.pgc.handler.call({args:[args[1],args[2]||Number(args[3])],output:document.body});
    }};
  },{story:data,passages});
  await adapter.addScriptTag({path:path.join(root,'src/game.js')});
  assert.equal(await adapter.evaluate(()=>Config.history.maxStates),1);
  for(const initial of ['WW','WU','UW','UU'])for(const final of ['WW','WU','UW','UU']){
    await adapter.evaluate(()=>{State.variables={};Engine.play('Library');});
    for(const [who,i]of [['noah',0],['lea',1]])await adapter.locator('input[name="'+who+'"][value="'+initial[i]+'"]').check();
    await adapter.locator('button[type="submit"]').click();await adapter.locator('[data-action="cafeteria"]').click();
    for(const [who,i]of [['noah',0],['lea',1]])await adapter.locator('input[name="'+who+'"][value="'+final[i]+'"]').check();
    await adapter.locator('button[type="submit"]').click();await adapter.locator('[data-action="ending"]').click();
    assert.equal(await adapter.locator('h1').innerText(),data.endings[expected[initial][final][1]].title);
  }
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  const report={routes:routeChecks,stopChecks,macroAdapterRoutes:16,formValidation:true,replay:true,restart:true,comparison:true,offline:true,mobileOverflow:false,passages:29,consoleErrors:errors.length,note:'Macro adapter tested against a public-API host, not a downloaded SugarCube distribution.'};
  fs.writeFileSync(path.join(root,'qa/test-results.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});
