import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,decode,evolveCost,need,start} from './core.mjs';

const max=Number.MAX_SAFE_INTEGER;

test('victory rejects unsafe counters atomically and keeps a reloadable save',()=>{
 const bossVictory={type:'victory',xp:95,gold:8,boss:true};
 for(const field of ['gold','kills','tokens']){
  const s={...start(),[field]:max};
  const before=JSON.stringify(s);
  assert.equal(apply(s,bossVictory),false,field);
  assert.equal(JSON.stringify(s),before);
  assert.deepEqual(decode(before),s);
 }

 const s={...start(),gold:max-8,kills:max-1,tokens:max-1};
 assert.equal(apply(s,bossVictory),true);
 for(const field of ['gold','kills','tokens'])assert.equal(s[field],max);
 assert.deepEqual(decode(JSON.stringify(s)),s);
});

test('inventory transactions preserve quantity and gold if either would overflow',()=>{
 const s=start();
 s.gold=max-4;
 s.bag.shard=2;
 assert.equal(apply(s,{type:'sell',item:'shard'}),true);
 assert.equal(s.gold,max);
 assert.equal(s.bag.shard,1);
 const afterSale=JSON.stringify(s);
 assert.equal(apply(s,{type:'sell',item:'shard'}),false);
 assert.equal(JSON.stringify(s),afterSale);

 s.bag.shard=max-1;
 assert.equal(apply(s,{type:'pickup',item:'shard'}),true);
 const afterPickup=JSON.stringify(s);
 assert.equal(apply(s,{type:'pickup',item:'shard'}),false);
 assert.equal(s.bag.shard,max);
 assert.equal(JSON.stringify(s),afterPickup);
 assert.deepEqual(decode(afterPickup),s);
});

test('large XP gains use exact level costs and serialize only safe integers',()=>{
 const s={...start(),xp:29};
 const reward=BigInt(max)+29n;
 assert.equal(apply(s,{type:'victory',xp:max,gold:0}),true);
 const earned=BigInt(s.level-1);
 const spent=earned*(25n+5n*earned);
 assert.ok(earned>1_000_000n);
 assert.equal(spent+BigInt(s.xp),reward);
 assert.ok(s.xp>=0 && s.xp<need(s));
 assert.deepEqual(decode(JSON.stringify(s)),s);
});

test('XP that cannot fit a saved field leaves a valid high-level save intact',()=>{
 const s={...start(),level:max,xp:max-1};
 assert.equal(apply(s,{type:'victory',xp:1,gold:0}),true);
 assert.equal(s.xp,max);
 const before=JSON.stringify(s);
 assert.equal(apply(s,{type:'victory',xp:1,gold:7,boss:true}),false);
 assert.equal(JSON.stringify(s),before);
 assert.deepEqual(decode(before),s);
});

test('evolution rejects costs above the exact range of persisted gold',()=>{
 const tier=Math.floor((max-20)/12);
 const s={...start(),tier,level:tier+3};
 s.gold=evolveCost(s);
 assert.ok(Number.isSafeInteger(s.gold));
 assert.equal(apply(s,{type:'evolve'}),true);
 s.gold=max;
 const before=JSON.stringify(s);
 assert.equal(apply(s,{type:'evolve'}),false);
 assert.equal(JSON.stringify(s),before);
 assert.deepEqual(decode(before),s);
});
