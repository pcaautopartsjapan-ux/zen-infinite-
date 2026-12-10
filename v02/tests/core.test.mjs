import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialState,stats,item,command,gainXP,needXP,evolution,encode,decode,reward,marketStock,buyPrice,SAVE_KEY,rescaleHP} from '../src/core.js';
test('V0.2 uses a separate save key and complete starter equipment',()=>{
  const s=initialState();assert.notEqual(SAVE_KEY,'zen-v1');assert.equal(s.inventory.length,6);assert.equal(stats(s).weapon,'sword');
});
test('all four weapons equip and change attack configuration',()=>{
  const s=initialState();for(const type of ['sword','bow','spear','staff']){assert.equal(command(s,{id:type,type:'equip',itemId:'starter-'+type}).ok,true);assert.equal(stats(s).weapon,type);}
});
test('requirements reject high level gear without mutation',()=>{
  const s=initialState();s.inventory.push(item('sword',20n,2,'future'));const before=encode(s);assert.equal(command(s,{id:'one',type:'equip',itemId:'future'}).ok,false);assert.equal(encode(s),before);
});
test('armor and charm contribute to derived stats',()=>{
  const s=initialState(),old=stats(s);s.inventory.push(item('armor',1n,2,'plate'),item('charm',1n,2,'orb'));
  command(s,{id:'a',type:'equip',itemId:'plate'});command(s,{id:'b',type:'equip',itemId:'orb'});assert.ok(stats(s).maxHP>old.maxHP);assert.ok(stats(s).defense>old.defense);assert.ok(stats(s).attack>old.attack);
});
test('exact XP boundaries and evolution every ten levels',()=>{
  const s=initialState();assert.equal(gainXP(s,19n),0n);assert.equal(gainXP(s,1n),1n);assert.equal(s.lv,2n);assert.equal(s.xp,0n);
  s.lv=10n;s.xp=0n;gainXP(s,needXP(s));assert.equal(evolution(s),1n);
});
test('progression exceeds safe integer levels without precision loss or per-level loops',()=>{
  const s=initialState();s.lv=9007199254740993n;const old=s.lv;gainXP(s,s.lv*20n);assert.equal(s.lv,old+1n);assert.equal(s.xp,0n);
  const t=initialState();gainXP(t,10n**100n);assert.ok(t.lv>10n**40n);assert.ok(t.xp<needXP(t));assert.equal(decode(encode(t)).lv,t.lv);
});
test('kill awards gold XP loot and advances zone after five kills',()=>{
  const s=initialState();for(let k=0;k<5;k++)reward(s,1n,false,()=>.1);assert.equal(s.kills,5n);assert.equal(s.wave,2n);assert.equal(s.gold,55n);assert.equal(s.inventory.length,11);assert.ok(s.lv>1n);
});
test('inventory is bounded, rewards continue when full',()=>{
  const s=initialState();while(s.inventory.length<80)s.inventory.push(item('sword',1n,0,'extra-'+s.inventory.length));const result=reward(s,1n,true,()=>0);assert.equal(result.drop,null);assert.equal(s.inventory.length,80);assert.equal(s.kills,1n);
});
test('NPC buy/sell pricing, idempotency and stale offers',()=>{
  const s=initialState();s.gold=1000n;const offer=marketStock(s)[0],price=buyPrice(offer);
  assert.equal(command(s,{id:'buy-1',type:'buy',itemId:offer.id}).ok,true);const after=encode(s);assert.equal(command(s,{id:'buy-1',type:'buy',itemId:offer.id}).ok,false);assert.equal(encode(s),after);assert.equal(s.gold,1000n-price);
  const bought=s.inventory.at(-1);assert.equal(command(s,{id:'sell-1',type:'sell',itemId:bought.id}).ok,true);assert.equal(s.gold,1000n-price+10n);
  s.lv=2n;assert.equal(command(s,{id:'stale',type:'buy',itemId:offer.id}).ok,false);
});
test('cannot sell equipped gear, overspend or buy past capacity',()=>{
  const s=initialState();const before=encode(s);assert.equal(command(s,{id:'sell',type:'sell',itemId:s.equipped.weapon}).ok,false);assert.equal(command(s,{id:'buy',type:'buy',itemId:marketStock(s)[0].id}).ok,false);assert.equal(encode(s),before);
  s.gold=10000n;while(s.inventory.length<80)s.inventory.push(item('sword',1n,0,'extra-'+s.inventory.length));assert.equal(command(s,{id:'full',type:'buy',itemId:marketStock(s)[0].id}).ok,false);
});
test('save roundtrip preserves exact state and never accepts malformed state',()=>{
  const s=initialState();command(s,{id:'bow',type:'equip',itemId:'starter-bow'});assert.equal(encode(decode(encode(s))),encode(s));
  for(const raw of ['null','[]','{}','<script>','{"version":1}', 'a'.repeat(200001)])assert.throws(()=>decode(raw));
  for(const alter of [a=>a.gold='-1',a=>a.lv='1e9',a=>a.inventory.push(a.inventory[0]),a=>a.equipped.weapon='starter-armor',a=>a.inventory[0].id='<img>',a=>a.nextId=0,a=>a.xp='999',a=>a.processed=[5]]){const a=JSON.parse(encode(s));alter(a);assert.throws(()=>decode(JSON.stringify(a)));}
});
test('save validation rejects colliding next-id counter',()=>{
  const s=initialState();s.inventory.push(item('bow',1n,0,'loot-100'));assert.throws(()=>decode(encode(s)));s.nextId=101;assert.doesNotThrow(()=>decode(encode(s)));
});
test('down-equipping at one HP preserves life and respects health ratio',()=>{
  assert.equal(rescaleHP(1n,1000n,100n),1n);assert.equal(rescaleHP(50n,100n,200n),100n);assert.equal(rescaleHP(0n,100n,50n),0n);
});
