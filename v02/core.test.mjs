import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,start,stats,decode,localAdapter,saveKey,inArc,rollDrop,evolveCost,evolveLevel,traitChoices,withinLane,rarities} from './core.mjs';

function testLocks(){
 let held=false;
 return {
  get held(){return held;},
  async request(name,options,use){
   assert.deepEqual(options,{mode:'exclusive',ifAvailable:true});
   if(held)return use(null);
   held=true;
   try{return await use({name,mode:'exclusive'});}finally{held=false;}
  }
 };
}
const nextTurn=()=>new Promise(resolve=>setImmediate(resolve));

test('shop and inventory enforce ownership, level and no selling the only equipped item',()=>{
 const s=start();s.gold=100;
 assert.equal(apply(s,{type:'buy',item:'plate'}),true);
 assert.equal(apply(s,{type:'buy',item:'plate'}),false);
 assert.equal(apply(s,{type:'equip',item:'plate'}),false);
 assert.equal(apply(s,{type:'sell',item:'sword'}),false);
 s.level=2;
 assert.equal(apply(s,{type:'equip',item:'plate'}),true);
 assert.equal(s.gear.armor,'plate');assert.equal(stats(s).def,3);
 assert.equal(apply(s,{type:'sell',item:'coat'}),true);
 assert.equal(s.gold,63);
});
test('XP and evolution continue at high levels without a design cap',()=>{
 const s=start();s.level=10001;s.tier=9999;s.gold=evolveCost(s);
 const before=stats(s).damage;
 assert.equal(s.level,evolveLevel(s));
 assert.equal(apply(s,{type:'evolve'}),true);
 assert.equal(s.tier,10000);assert.ok(stats(s).damage>before);
 assert.equal(apply(s,{type:'victory',xp:100030,gold:10}),true);
 assert.equal(s.level,10002);assert.equal(s.xp,0);
});
test('local save reloads all three slots and corrupt data falls back to a temporary starter',async()=>{
 const data=new Map([['zen-v1','original']]);
 const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const locks=testLocks();
 const a=localAdapter(storage,locks);await a.ready;
 for(const item of ['bow','ring']){
  assert.equal(a.command({type:'pickup',item}),'saved');
  assert.equal(a.command({type:'equip',item}),'saved');
 }
 a.close();await nextTurn();
 const b=localAdapter(storage,locks);await b.ready;
 assert.deepEqual(b.state,a.state);assert.equal(data.get('zen-v1'),'original');
 b.close();await nextTurn();
 data.set(saveKey,'{broken');
 const c=localAdapter(storage,locks);await c.ready;
 assert.deepEqual(c.state,start());assert.equal(c.status,'corrupt');c.close();
 assert.deepEqual(decode(JSON.stringify({...start(),gear:{weapon:'constructor'}})).gear,start().gear);
});
test('storage failure does not stop gameplay',async()=>{
 let attemptedWrite=false;
 const a=localAdapter({getItem(){throw Error('blocked');},setItem(){attemptedWrite=true;}},testLocks());
 await a.ready;
 assert.equal(a.persistent,false);assert.equal(a.command({type:'buy',item:'ring'}),'temporary');
 assert.equal(a.status,'unreadable');assert.equal(attemptedWrite,false);a.close();
});
test('loot uses candidate items and attack arcs wrap across pi',()=>{
 assert.equal(rollDrop(.5,0,1),'shard');
 assert.equal(rollDrop(.12,0,2),'spear');
 assert.equal(inArc(Math.PI-.02,-Math.PI+.03,.1),true);
 assert.equal(inArc(0,Math.PI,.5),false);
});
test('legacy saves retain progress and gain one trait choice per five completed evolutions',()=>{
 const legacy={...start(),level:40,tier:10};
 delete legacy.traits;
 delete legacy.difficulty;
 delete legacy.tokens;
 const s=decode(JSON.stringify(legacy));
 assert.equal(s.level,40);
 assert.equal(traitChoices(s),2);
 assert.equal(s.difficulty,'standard');
 assert.equal(apply(s,{type:'trait',value:'constructor'}),false);
 assert.equal(apply(s,{type:'trait',value:'guard'}),true);
 assert.equal(apply(s,{type:'trait',value:'agility'}),true);
 assert.equal(apply(s,{type:'trait',value:'force'}),false);
 assert.equal(stats(s).def,stats({...legacy,traits:start().traits}).def+1);
 assert.ok(stats(s).speed>stats({...legacy,traits:start().traits}).speed);
 assert.deepEqual(decode(JSON.stringify(s)),s);
});
test('five boss victories guarantee the Rare reward and difficulty persists',()=>{
 const s=start();
 assert.equal(apply(s,{type:'difficulty',value:'constructor'}),false);
 assert.equal(apply(s,{type:'difficulty',value:'veteran'}),true);
 for(let i=0;i<4;i++)apply(s,{type:'victory',xp:95,gold:40,boss:true});
 assert.equal(apply(s,{type:'redeem'}),false);
 apply(s,{type:'victory',xp:95,gold:40,boss:true});
 assert.equal(apply(s,{type:'redeem'}),true);
 assert.equal(s.tokens,0);
 assert.equal(apply(s,{type:'equip',item:'guardian'}),true);
 assert.equal(apply(s,{type:'sell',item:'guardian'}),false);
 assert.deepEqual(decode(JSON.stringify(s)),s);
 assert.deepEqual(rarities,['Common','Uncommon','Rare','Epic','Legendary','Mythic','Divine','Infinite']);
});
test('directional telegraphs hit only inside the drawn forward lane',()=>{
 assert.equal(withinLane(20,80,Math.PI/2,100,25),true);
 assert.equal(withinLane(30,80,Math.PI/2,100,25),false);
 assert.equal(withinLane(0,-1,Math.PI/2,100,25),false);
 assert.equal(withinLane(0,101,Math.PI/2,100,25),false);
});

test('corrupt and unsupported saves retain exact bytes until guarded recovery reset',async()=>{
 const legacy={...start(),level:42};
 const invalidSaves=[['','corrupt'],['{broken','corrupt'],
  [JSON.stringify({...legacy,tokens:Number.MAX_SAFE_INTEGER+1}),'corrupt'],
  [JSON.stringify({...legacy,bag:{...legacy.bag,ring:Number.MAX_SAFE_INTEGER+1}}),'corrupt'],
  [JSON.stringify({...legacy,version:999}),'unsupported']];
 for(const [raw,reason] of invalidSaves){
  let stored=raw;
  const locks=testLocks();
  const adapter=localAdapter({getItem:()=>stored,setItem(key,value){
   assert.equal(key,saveKey);assert.ok(locks.held);stored=value;
  }},locks);
  await adapter.ready;
  assert.equal(adapter.status,reason);
  assert.equal(adapter.recoveryRaw,raw);
  assert.equal(adapter.canResetRecovery,true);
  assert.equal(adapter.command({type:'buy',item:'ring'}),'temporary');
  assert.equal(stored,raw);
  assert.equal(adapter.resetRecovery(raw+' '),'rejected');
  assert.equal(stored,raw);
  assert.equal(adapter.resetRecovery(raw),'saved');
  assert.equal(adapter.recoveryRaw,null);
  assert.deepEqual(adapter.state,start());
  assert.deepEqual(JSON.parse(stored),{...start(),revision:1});
  adapter.close();
 }
});

test('save locking excludes another writer and reacquisition reads the latest revision',async()=>{
 const locks=testLocks();
 const legacy={...start(),level:42};
 delete legacy.tokens;delete legacy.traits;delete legacy.difficulty;
 let stored=JSON.stringify(legacy);
 const storage={getItem:()=>stored,setItem(key,value){
  assert.equal(key,saveKey);assert.ok(locks.held);stored=value;
 }};
 const first=localAdapter(storage,locks),busy=localAdapter(storage,locks);
 await Promise.all([first.ready,busy.ready]);
 assert.equal(busy.status,'busy');
 assert.equal(first.state.level,42);
 assert.equal(first.command({type:'victory',xp:17,gold:8}),'saved');
 assert.equal(busy.command({type:'buy',item:'bow'}),'temporary');
 assert.equal(JSON.parse(stored).kills,1);
 assert.equal(JSON.parse(stored).bag.bow,undefined);
 first.close();await nextTurn();
 assert.equal(busy.status,'busy');
 const writer=localAdapter(storage,locks);await writer.ready;
 assert.equal(writer.state.kills,1);
 assert.equal(writer.command({type:'buy',item:'bow'}),'saved');
 assert.equal(JSON.parse(stored).revision,2);
 assert.equal(JSON.parse(stored).kills,1);
 busy.close();writer.close();
});

test('byte comparison rejects stale commands and stale recovery resets inside the lock',async()=>{
 for(const raw of [JSON.stringify(start()),'{broken']){
  let stored=raw;
  const adapter=localAdapter({getItem:()=>stored,setItem(){assert.fail('stale write');}},testLocks());
  await adapter.ready;
  stored=JSON.stringify({...start(),level:42,revision:5});
  assert.equal(raw==='{broken'?adapter.resetRecovery(raw):adapter.command({type:'buy',item:'ring'}),'rejected');
  assert.equal(adapter.status,'stale');
  assert.deepEqual(adapter.state,start());
  assert.equal(adapter.recoveryRaw,null);
  assert.equal(JSON.parse(stored).level,42);
  adapter.close();
 }
});

test('unavailable locking leaves even valid data temporary and never attempts a write',async()=>{
 const raw=JSON.stringify({...start(),level:42});
 for(const locks of [undefined,{request:async()=>{throw Error('blocked');}},
  {request:async(name,options,use)=>use({name,mode:'shared'})}]){
  let writes=0;
  const adapter=localAdapter({getItem:()=>raw,setItem(){writes++;}},locks);
  await adapter.ready;
  assert.equal(adapter.state.level,42);
  assert.equal(adapter.status,'unavailable');
  assert.equal(adapter.command({type:'buy',item:'ring'}),'temporary');
  assert.equal(writes,0);
  adapter.close();
 }
});

test('storage write failure does not falsely persist the command or later temporary progress',async()=>{
 let writes=0;
 const raw=JSON.stringify({...start(),level:42});
 const adapter=localAdapter({getItem:()=>raw,setItem(){writes++;throw Error('quota');}},testLocks());
 await adapter.ready;
 assert.equal(adapter.command({type:'victory',xp:17,gold:8,boss:true}),'temporary');
 assert.equal(adapter.state.tokens,1);
 assert.equal(adapter.command({type:'pickup',item:'ring'}),'temporary');
 assert.equal(adapter.state.bag.ring,1);
 assert.equal(adapter.status,'write-failed');
 assert.equal(writes,1);
 assert.equal(JSON.parse(raw).tokens,0);
 adapter.close();
});
