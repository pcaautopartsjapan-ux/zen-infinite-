import test from 'node:test';
import assert from 'node:assert/strict';
import {createHuntClock} from './hunt-clock.mjs';

test('hunt expires after 300 real active seconds at normal and slow frame rates',()=>{
 for(const interval of [1000/60,50,500]){
  const clock=createHuntClock();
  clock.setRunning(true,2000);
  for(let now=2000;now<301999;now+=interval){
   clock.setRunning(true,now);
   assert.ok(clock.timeLeft(now)>0);
  }
  assert.equal(clock.timeLeft(301999),1);
  assert.equal(clock.timeLeft(302000),0);
  assert.equal(clock.timeLeft(488888),0);
 }
});

test('idle, menu and hidden intervals count only while the hunt clock is running',()=>{
 const clock=createHuntClock();
 assert.equal(clock.timeLeft(30_000),300_000);
 clock.setRunning(true,30_000);
 clock.setRunning(false,31_250);
 clock.setRunning(false,91_000);
 assert.equal(clock.timeLeft(95_000),298_750);
 clock.setRunning(true,110_000);
 clock.setRunning(false,132_000);
 assert.equal(clock.timeLeft(400_000),276_750);
 clock.setRunning(true,500_000);
 assert.equal(clock.timeLeft(776_749),1);
 assert.equal(clock.timeLeft(776_750),0);
});
