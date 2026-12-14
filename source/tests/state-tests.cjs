/* Execute real game event handlers in a small DOM harness. This is not a browser
   rendering test. The independent expected table is copied from the GDD. */
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const base = path.resolve(__dirname,'..');
const story = JSON.parse(fs.readFileSync(path.join(base,'src/story.json'),'utf8'));
const js = fs.readFileSync(path.join(base,'src/game.js'),'utf8');
const expected={WW:{WW:[1,'A'],UW:[2,'C'],WU:[3,'B'],UU:[4,'D']},WU:{WU:[5,'B'],UU:[6,'D'],WW:[7,'A'],UW:[8,'C']},UW:{UW:[9,'C'],WW:[10,'A'],UU:[11,'D'],WU:[12,'B']},UU:{UU:[13,'D'],WU:[14,'B'],UW:[15,'C'],WW:[16,'A']}};
const decode=s=>s.replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
const attrs=text=>Object.fromEntries([...text.matchAll(/([\w-]+)="([^"]*)"/g)].map(m=>[m[1],decode(m[2])]));
class Node {
  constructor(tag='div',a={}){this.tag=tag;Object.assign(this,a);this.dataset={};if(a['data-action'])this.dataset.action=a['data-action'];if(a['data-stage'])this.dataset.stage=a['data-stage'];this.events={};this.children=[];this.checked=false;this.hidden=false;this.textContent='';}
  set innerHTML(text){
    this.html=text;this.children=[];this.form=null;this.buttons=[];this.inputs=[];this.error=new Node('p');this.title=new Node('h1');
    const f=text.match(/<form\b([^>]*)>/);if(f){this.form=new Node('form',attrs(f[1]));this.form.owner=this;}
    for(const m of text.matchAll(/<input\b([^>]*)>/g)){const input=new Node('input',attrs(m[1]));input.owner=this;this.inputs.push(input);}
    for(const m of text.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)){const b=new Node('button',attrs(m[1]));b.textContent=decode(m[2].replace(/<[^>]*>/g,''));b.owner=this;this.buttons.push(b);}
  }
  get innerHTML(){return this.html||'';}
  appendChild(el){this.children.push(el);return el;}
  replaceChildren(){this.children=[];}
  addEventListener(type,fn){(this.events[type]||=[]).push(fn);}
  focus(){this.focused=true;}
  querySelector(selector){
    if(this.tag==='form')return this.owner.querySelector(selector);
    if(selector==='#paired-choices')return this.form;
    if(selector==='#form-error')return this.error;
    if(selector==='h1')return this.title;
    if(selector.startsWith('input')){const name=selector.match(/name="([^"]*)"/)?.[1];const value=selector.match(/value="([^"]*)"/)?.[1];return this.inputs.find(n=>(!name||n.name===name)&&(!value||n.value===value));}
    return null;
  }
  querySelectorAll(selector){if(selector==='[data-action]')return this.buttons.filter(n=>n.dataset.action);return [];}
}
function host(sugarcube=false){
  const outer=new Node('main');const context={console,window:{scrollTo(){}},document:{createElement:tag=>new Node(tag)},requestAnimationFrame:fn=>fn(),FormData:class{constructor(form){this.entries=form.owner.inputs.filter(i=>i.checked);}get(name){return this.entries.find(i=>i.name===name)?.value||null;}}};
  context.window.PGC_STORY=story;
  if(sugarcube){
    context.State={variables:{}};context.Config={history:{}};context.setup={};context.registered={};context.Macro={add(name,handler){context.registered[name]=handler;}};
    context.Engine={play(name){
      let args;
      if(name.startsWith('Bridge '))args=['bridge',name.slice(7)];
      else if(name.startsWith('Route '))args=['route',Number(name.slice(6))];
      else if(name.startsWith('Ending '))args=['ending',name.slice(7)];
      else args=[{Start:'start',Library:'library',Cafeteria:'cafeteria',Discussion:'discussion',Stopped:'stopped'}[name]];
      context.State.variables=JSON.parse(JSON.stringify(context.State.variables));
      outer.replaceChildren();context.registered.pgc.handler.call({args,output:outer});
    }};
  }
  vm.createContext(context);vm.runInContext(js,context);
  const app=context.window.PGC;
  if(sugarcube)context.Engine.play('Start');else app.startOffline(outer);
  const api={app,outer,context,root:()=>outer.children[0],state:()=>JSON.parse(JSON.stringify(app.snapshot()))};
  api.click=action=>{const button=api.root().buttons.find(b=>b.dataset.action===action);assert.ok(button,'Missing button '+action);for(const fn of button.events.click||[])fn();};
  api.choose=(name,value)=>{const input=api.root().inputs.find(i=>i.name===name&&i.value===value);assert.ok(input);for(const i of api.root().inputs)if(i.name===name)i.checked=false;input.checked=true;for(const fn of api.root().form.events.change||[])fn({target:input});};
  api.submit=()=>{for(const fn of api.root().form.events.submit||[])fn({preventDefault(){}});};
  api.pair=pair=>{api.choose('noah',pair[0]);api.choose('lea',pair[1]);api.submit();};
  return api;
}
function start(mode){const h=host(mode);h.click('begin');return h;}
function cafeteria(initial,mode){const h=start(mode);h.pair(initial);h.click('cafeteria');return h;}
let fullRoutes=0,stopCases=0;
for(const sc of [false,true]){
  for(const initial of Object.keys(expected))for(const final of Object.keys(expected[initial])){
    const h=cafeteria(initial,sc);
    for(const [name,i]of [['noah',0],['lea',1]])for(const v of ['W','U'])assert.ok(h.root().html.includes(story.choices.cafeteria[name][initial[i]+v].replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))));
    h.pair(final);const [route,ending]=expected[initial][final];const s=h.state();
    assert.equal(s.route,route);assert.equal(s.ending,ending);assert.equal(s.scene,'route');
    assert.deepEqual(s.changes,{noah:Number(initial[0]!==final[0]),lea:Number(initial[1]!==final[1])});
    assert.ok(h.root().html.includes(story.routes.find(r=>r.id===route).text.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))));
    h.click('ending');assert.equal(h.state().scene,'ending');assert.ok(decode(h.root().html).includes(story.endings[ending].title));
    assert.equal(h.root().buttons.filter(b=>['discuss','replay','restart','stop'].includes(b.dataset.action)).length,5); // global stop plus four menu options
    h.click('discuss');assert.equal(h.state().scene,'discussion');for(const p of story.prompts)assert.ok(decode(h.root().html).includes(p.replace(/^“|”$/g,'')));
    fullRoutes++;
  }
  const invalid=start(sc);invalid.submit();assert.equal(invalid.state().scene,'library');assert.ok(invalid.root().error.textContent);
  invalid.choose('noah','W');assert.equal(invalid.state().initial.noah,null);invalid.submit();assert.equal(invalid.state().scene,'library');
  for(const stage of ['library','cafeteria'])for(const who of ['noah','lea'])for(const other of [false,true]){
    const h=stage==='library'?start(sc):cafeteria('WU',sc);
    if(other)h.choose(who==='noah'?'lea':'noah','W');
    h.choose(who,'STOP');assert.equal(h.state().scene,'stopped');assert.equal(h.state().ending,null);assert.equal(h.state().route,null);assert.equal(h.root().buttons.length,0);assert.equal(h.root().inputs.length,0);stopCases++;
  }
  for(const target of ['start','library','bridge','cafeteria','route','ending','discussion']){
    const h=host(sc);
    if(target!=='start')h.click('begin');
    if(['bridge','cafeteria','route','ending','discussion'].includes(target))h.pair('WW');
    if(['cafeteria','route','ending','discussion'].includes(target))h.click('cafeteria');
    if(['route','ending','discussion'].includes(target))h.pair('WW');
    if(['ending','discussion'].includes(target))h.click('ending');
    if(target==='discussion')h.click('discuss');
    h.click('stop');assert.equal(h.state().scene,'stopped');assert.equal(h.root().buttons.length,0);stopCases++;
  }
  const h=cafeteria('WU',sc);h.pair('UW');h.click('ending');h.click('replay');
  assert.deepEqual(h.state().initial,{noah:'W',lea:'U'});assert.deepEqual(h.state().final,{noah:null,lea:null});assert.deepEqual(h.state().changes,{noah:0,lea:0});assert.equal(h.state().route,null);assert.equal(h.state().ending,null);assert.equal(h.root().inputs.some(i=>i.checked),false);
  h.pair('WW');h.click('ending');const history=h.app.getSession();assert.equal(history.previous.ending,'C');assert.equal(history.current.ending,'A');
  h.click('discuss');assert.ok(h.root().html.includes('Previous version'));h.click('ending');assert.equal(JSON.stringify(h.app.getSession()),JSON.stringify(history));
  h.click('restart');assert.deepEqual(h.state().initial,{noah:null,lea:null});assert.equal(h.state().route,null);
  if(sc){assert.equal(h.context.Config.history.maxStates,1);assert.equal(h.context.Config.history.controls,false);}
}
const report={completePlaythroughs:fullRoutes,offlineRoutes:16,sugarCubeApiAdapterRoutes:16,stopCases,formValidation:'passed',atomicDecisions:'passed',replayReset:'passed',restart:'passed',endingComparison:'passed',actualBrowserRendering:'not run: Chromium socket creation is restricted',actualSugarCubeDistribution:'not available in this environment; adapter exercised with public API host'};
fs.writeFileSync(path.join(base,'qa/state-test-results.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
