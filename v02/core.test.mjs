import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,start,stats,decode,localAdapter,saveKey,inArc,rollDrop,evolveCost,evolveLevel} from './core.mjs';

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
test('local save reloads all three slots and corrupt data falls back to starter',()=>{
 const data=new Map([['zen-v1','original']]);
 const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const a=localAdapter(storage);
 a.command({type:'pickup',item:'bow'});a.command({type:'equip',item:'bow'});
 a.command({type:'pickup',item:'ring'});a.command({type:'equip',item:'ring'});
 const b=localAdapter(storage);
 assert.deepEqual(b.state,a.state);assert.equal(data.get('zen-v1'),'original');
 data.set(saveKey,'{broken');assert.deepEqual(localAdapter(storage).state,start());
 assert.deepEqual(decode(JSON.stringify({...start(),gear:{weapon:'constructor'}})).gear,start().gear);
});
test('storage failure does not stop gameplay',()=>{
 const a=localAdapter({getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}});
 assert.equal(a.persistent,false);assert.equal(a.command({type:'buy',item:'ring'}),true);
});
test('loot uses candidate items and attack arcs wrap across pi',()=>{
 assert.equal(rollDrop(.5,0,1),'shard');
 assert.equal(rollDrop(.12,0,2),'spear');
 assert.equal(inArc(Math.PI-.02,-Math.PI+.03,.1),true);
 assert.equal(inArc(0,Math.PI,.5),false);
});
