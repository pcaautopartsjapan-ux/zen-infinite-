// Node integration harness: real game module, synthetic DOM/canvas/input/storage.
// These tests do NOT certify browser rendering, touch hardware or CSS layout.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialState,encode,SAVE_KEY} from '../src/core.js';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
const previewCanvas=process.env.ZEN_RENDER_PREVIEW?createRequire(import.meta.url)('@napi-rs/canvas').createCanvas(960,560):null;
let raf,clock=0,storage=new Map(),windowHandlers={},elements={},confirmResult=false;
const no=()=>{};
const fakeCtx=new Proxy({createLinearGradient:()=>({addColorStop:no}),createRadialGradient:()=>({addColorStop:no})},{get:(o,k)=>o[k]??no,set:(o,k,v)=>(o[k]=v,true)});
class Element {
  constructor(id=''){this.id=id;this.children=[];this.style={};this.handlers={};this.attributes={};this.classList={add:no,remove:no};this.open=false;this.disabled=false;this.tagName='DIV';this.textContent='';}
  append(...xs){this.children.push(...xs);}replaceChildren(...xs){this.children=xs;}remove(){}focus(){document.activeElement=this;}
  setAttribute(k,v){this.attributes[k]=v;}setPointerCapture(){}getContext(){return previewCanvas?.getContext('2d')||fakeCtx;}
  getBoundingClientRect(){return {width:this.id==='arena'?960:82,height:this.id==='arena'?560:82,left:0,top:0};}
  addEventListener(k,f){(this.handlers[k]??=[]).push(f);}fire(k,e={}){(this.handlers[k]||[]).forEach(f=>f({preventDefault:no,pointerId:1,clientX:41,clientY:41,...e}));}
  click(){if(!this.disabled)this.onclick?.({detail:0});}showModal(){this.open=true;}close(){this.open=false;this.fire('close');}
}
async function boot(raw){
  storage=new Map(raw===undefined?[]:[[SAVE_KEY,raw]]);elements={};windowHandlers={};clock=0;
  globalThis.document={hidden:false,activeElement:null,body:new Element(),getElementById:id=>elements[id]??=new Element(id),createElement:tag=>{const e=new Element();e.tagName=tag.toUpperCase();return e;},addEventListener:(k,f)=>(windowHandlers[k]??=[]).push(f)};
  globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
  globalThis.addEventListener=(k,f)=>(windowHandlers[k]??=[]).push(f);
  globalThis.ResizeObserver=class{observe(){}};globalThis.devicePixelRatio=1;globalThis.requestAnimationFrame=f=>raf=f;globalThis.confirm=()=>confirmResult;
  globalThis.location={reload:no};
  await import('../src/game.js?harness='+Math.random());
}
function tick(count=1){for(let i=0;i<count;i++){clock+=1000/60;raf(clock);}}
function button(text){return elements.panelContent.children.flatMap(function flatten(e){return [e,...e.children.flatMap(flatten)];}).find(e=>e.tagName==='BUTTON'&&e.textContent===text);}
function key(type,code){(windowHandlers[type]||[]).forEach(f=>f({code,preventDefault:no}));}
test('runtime lifecycle with synthetic DOM: pause, real combat, equipment, save, modal and conflict',async()=>{
  await boot();tick(10);if(previewCanvas)writeFileSync('evidence/arena-render-node.png',previewCanvas.toBuffer('image/png'));assert.equal(elements.pauseOverlay.hidden,false);assert.equal(storage.has(SAVE_KEY),false);
  elements.resumeButton.click();tick(5);assert.equal(elements.pauseOverlay.hidden,true);
  // Hold actual attack handler while real enemy AI moves into range.
  elements.attackButton.fire('pointerdown');tick(1800);elements.attackButton.fire('pointerup');
  assert.ok(BigInt(JSON.parse(storage.get(SAVE_KEY)).kills)>0n,'actual game update awarded at least one combat kill');
  elements.inventoryButton.click();const hp=elements.hpText.textContent;tick(100);assert.equal(elements.hpText.textContent,hp,'modal freezes combat');
  const bow=elements.panelContent.children.flatMap(function flatten(e){return [e,...e.children.flatMap(flatten)];}).find(e=>e.attributes['aria-label']==='สวมใส่ ธนู starter-bow');bow.click();assert.equal(JSON.parse(storage.get(SAVE_KEY)).equipped.weapon,'starter-bow');
  elements.closePanel.click();key('keydown','KeyD');tick(20);key('keyup','KeyD');
  elements.saveButton.click();button('บันทึกตอนนี้').click();const saved=storage.get(SAVE_KEY);assert.ok(saved);
  // External writer change: game refuses subsequent writes.
  const other=JSON.parse(saved);other.revision++;storage.set(SAVE_KEY,JSON.stringify(other));button('บันทึกตอนนี้').click();assert.match(elements.saveStatus.textContent,/ขัดแย้ง/);assert.equal(storage.get(SAVE_KEY),JSON.stringify(other));
});
test('corrupt save is preserved, recovery cancel does not replace it, confirmed recovery works',async()=>{
  await boot('{broken');tick();assert.equal(storage.get(SAVE_KEY),'{broken');elements.resumeButton.click();
  const recovery=button('เก็บสำเนาและเริ่มเซฟใหม่');assert.ok(recovery);confirmResult=false;recovery.click();assert.equal(storage.get(SAVE_KEY),'{broken');
  confirmResult=true;recovery.click();assert.equal(JSON.parse(storage.get(SAVE_KEY)).version,2);assert.equal(JSON.parse(storage.get(SAVE_KEY)).lv,'1');assert.equal(elements.pauseOverlay.hidden,false);
});
test('valid save reload restores equipment, exact level and gold; V0.1 untouched',async()=>{
  const s=initialState();s.lv=12345678901234567890n;s.gold=999999999999999999n;s.equipped.weapon='starter-staff';
  const raw=encode(s);await boot(raw);storage.set('zen-v1','V0.1 sentinel');tick();elements.saveButton.click();button('บันทึกตอนนี้').click();const saved=JSON.parse(storage.get(SAVE_KEY));assert.equal(saved.lv,s.lv.toString());assert.equal(saved.gold,s.gold.toString());assert.equal(saved.equipped.weapon,'starter-staff');assert.equal(storage.get('zen-v1'),'V0.1 sentinel');
});
