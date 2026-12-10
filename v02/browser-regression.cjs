const assert = require('node:assert/strict');
const {mkdir, readFile} = require('node:fs/promises');
const {join} = require('node:path');
const {chromium} = require('playwright');

const url = process.env.ZEN_TEST_URL || 'http://127.0.0.1:8765/v02/';
const screenshotDir = process.env.ZEN_SCREENSHOT_DIR;
const saveKey = 'zen-system-v02';
const legacy = {
 version:1, level:1, xp:0, gold:28, tier:0, kills:0,
 bag:{sword:1, coat:1}, gear:{weapon:'sword', armor:'coat', charm:null}
};

async function capture(page, name){
 if(!screenshotDir)return;
 await mkdir(screenshotDir,{recursive:true});
 await page.screenshot({path:join(screenshotDir,'regression-'+name+'.png'),fullPage:true});
}
async function activate(page, selector){
 await page.locator(selector).evaluate(button=>button.click());
}
async function readSave(page){
 return page.evaluate(key=>JSON.parse(localStorage.getItem(key)),saveKey);
}
async function waitForSaveStatus(page, status){
 await page.waitForFunction(expected=>document.querySelector('#save-status')?.dataset.status===expected,status,{polling:25});
}
async function addFixture(page, {raw, controlledFrames=false, disableLocks=false, fixedRandom=false}={}){
 await page.addInitScript(({key,raw,controlledFrames,disableLocks,fixedRandom})=>{
  if(raw!==undefined&&!sessionStorage.getItem('zen-test-seeded')){
   localStorage.setItem(key,raw);
   sessionStorage.setItem('zen-test-seeded','true');
  }
  if(disableLocks)Object.defineProperty(navigator,'locks',{value:undefined});
  if(fixedRandom)Math.random=()=>.5;
  if(!controlledFrames)return;
  let now=1000, nextFrame=0, hidden=false;
  const callbacks=new Map();
  Object.defineProperty(performance,'now',{value:()=>now});
  Object.defineProperty(document,'hidden',{get:()=>hidden});
  Object.defineProperty(document,'visibilityState',{get:()=>hidden?'hidden':'visible'});
  window.requestAnimationFrame=callback=>{callbacks.set(++nextFrame,callback);return nextFrame;};
  window.cancelAnimationFrame=id=>callbacks.delete(id);
  window.zenTestMessages=[];
  window.zenTestFrames=(elapsed,frameMs)=>{
   const stop=now+elapsed;
   while(now<stop){
    now=Math.min(stop,now+frameMs);
    const queued=Array.from(callbacks.values());
    callbacks.clear();
    if(!hidden)for(const callback of queued)callback(now);
    else for(const callback of queued)window.requestAnimationFrame(callback);
    const log=document.querySelector('#log')?.textContent;
    if(log&&log!==window.zenTestMessages.at(-1))window.zenTestMessages.push(log);
   }
  };
  window.zenTestVisibility=value=>{
   hidden=value;
   document.dispatchEvent(new Event('visibilitychange'));
  };
 },{key:saveKey,raw,controlledFrames,disableLocks,fixedRandom});
}
async function advance(page, elapsed, frameMs=25){
 await page.evaluate(([elapsed,frameMs])=>window.zenTestFrames(elapsed,frameMs),[elapsed,frameMs]);
}
async function killFirstSlime(page){
 await page.keyboard.down('d');
 await advance(page,200);
 await page.keyboard.up('d');
 await page.keyboard.down('Space');
 try{await advance(page,1800);}finally{await page.keyboard.up('Space');}
}
async function moveRight(page, elapsed){
 await page.keyboard.down('d');
 try{await advance(page,elapsed);}finally{await page.keyboard.up('d');}
}
async function withContext(browser, label, scenario){
 const context=await browser.newContext();
 const errors=[];
 context.on('page',page=>page.on('pageerror',error=>errors.push(error.message)));
 try{
  await scenario(context);
  assert.deepEqual(errors,[]);
  console.log('PASS regression '+label);
 }finally{await context.close();}
}
async function armor(context){
 const page=await context.newPage();
 const state={...legacy,level:4,bag:{...legacy.bag,plate:1,frost:1},gear:{...legacy.gear,armor:'frost'}};
 await addFixture(page,{raw:JSON.stringify(state),controlledFrames:true});
 await page.goto(url);
 await waitForSaveStatus(page,'saved');
 const hp=async()=> (await page.locator('#hptext').textContent()).split('/').map(value=>Number(value.trim()));
 const openGear=()=>activate(page,'[data-panel=gear]');
 const equip=name=>page.locator('.item').filter({hasText:name}).getByRole('button',{name:'สวมใส่',exact:true}).evaluate(button=>button.click());
 const [fullFrost,frostMax]=await hp();
 assert.equal(fullFrost,frostMax);
 await openGear();
 await equip('เสื้อคลุมนักล่า');
 const [clamped,coatMax]=await hp();
 assert.equal(clamped,coatMax);
 assert.equal(frostMax-coatMax,29);
 await equip('เกราะจันทรา');
 assert.deepEqual(await hp(),[coatMax,frostMax]);
 await equip('เสื้อคลุมนักล่า');
 await activate(page,'#close');
 await moveRight(page,200);
 for(let i=0;i<20&&(await hp())[0]>55;i++)await advance(page,1000);
 const [injured,injuredMax]=await hp();
 assert.ok(injured>0&&injured<=55,'injured before repeated swaps: '+injured);
 assert.equal(injuredMax,coatMax);
 await openGear();
 for(let cycle=0;cycle<3;cycle++){
  await equip('เกราะอุกกาบาต');
  assert.deepEqual(await hp(),[injured,coatMax+16]);
  await equip('เกราะจันทรา');
  assert.deepEqual(await hp(),[injured,frostMax]);
  await equip('เสื้อคลุมนักล่า');
  assert.deepEqual(await hp(),[injured,coatMax]);
 }
 assert.equal((await readSave(page)).gear.armor,'coat');
 await capture(page,'armor');
}
async function recovery(context){
 const page=await context.newPage();
 const raw='{"version":1,"broken":';
 await addFixture(page,{raw});
 await page.goto(url);
 await waitForSaveStatus(page,'corrupt');
 await page.locator('[data-panel=shop]').click();
 await page.getByRole('button',{name:'ซื้อ 18',exact:true}).click();
 assert.equal(await page.evaluate(key=>localStorage.getItem(key),saveKey),raw);
 await page.locator('#close').click();
 await page.locator('#save-tools').click();
 assert.equal(await page.locator('#save-reset').isDisabled(),true);
 const pendingDownload=page.waitForEvent('download');
 await page.locator('#save-export').click();
 const download=await pendingDownload;
 assert.equal(await readFile(await download.path(),'utf8'),raw);
 assert.equal(await page.evaluate(key=>localStorage.getItem(key),saveKey),raw);
 await page.locator('#save-reset').click();
 assert.equal(await page.evaluate(key=>localStorage.getItem(key),saveKey),raw);
 await capture(page,'reset-confirmation');
 await page.locator('#save-reset-confirm').click();
 await waitForSaveStatus(page,'saved');
 const fresh=await readSave(page);
 assert.equal(fresh.level,1);
 assert.equal(fresh.gold,28);
 assert.equal(fresh.bag.ring,undefined);
}
async function singleWriter(context){
 const writer=await context.newPage();
 const reader=await context.newPage();
 await addFixture(writer,{raw:JSON.stringify({...legacy,gold:100})});
 await writer.goto(url);
 await waitForSaveStatus(writer,'saved');
 await reader.goto(url);
 await waitForSaveStatus(reader,'busy');
 await writer.locator('[data-panel=shop]').click();
 await writer.getByRole('button',{name:'ซื้อ 18',exact:true}).click();
 const latest=await readSave(writer);
 assert.equal(latest.bag.ring,1);
 await reader.locator('[data-panel=shop]').click();
 await reader.getByRole('button',{name:'ซื้อ 28',exact:true}).click();
 assert.deepEqual(await readSave(reader),latest);
 await reader.locator('#close').click();
 await reader.locator('#save-tools').click();
 await capture(reader,'blocked-tab');
 await writer.close();
 await reader.locator('#save-reload').click();
 await waitForSaveStatus(reader,'saved');
 const shop=reader.locator('[data-panel=shop]');
 if(await reader.locator('#panel').evaluate(dialog=>dialog.open))await reader.locator('#close').click();
 await shop.click();
 await reader.getByRole('button',{name:'ซื้อ 28',exact:true}).click();
 const combined=await readSave(reader);
 assert.equal(combined.bag.bow,1);
 assert.equal(combined.bag.ring,1);
 assert.equal(combined.gold,54);
 assert.ok(combined.revision>latest.revision);
}
async function temporaryRewards(context){
 const page=await context.newPage();
 const raw=JSON.stringify(legacy);
 await addFixture(page,{raw,controlledFrames:true,disableLocks:true});
 await page.goto(url);
 await waitForSaveStatus(page,'unavailable');
 await killFirstSlime(page);
 assert.match(await page.locator('#form').textContent(),/ชนะ 1/);
 assert.match(await page.locator('#log').textContent(),/ความคืบหน้าชั่วคราว/);
 await moveRight(page,230);
 const messages=await page.evaluate(()=>window.zenTestMessages);
 assert.ok(messages.some(msg=>/เก็บ วงแหวนตะวัน แล้ว.*ความคืบหน้าชั่วคราว/.test(msg)),JSON.stringify(messages));
 assert.equal(await page.evaluate(key=>localStorage.getItem(key),saveKey),raw);
 await capture(page,'temporary-pickup');
}
async function rejectedReward(context){
 const page=await context.newPage();
 const raw=JSON.stringify({...legacy,gold:Number.MAX_SAFE_INTEGER});
 await addFixture(page,{raw,controlledFrames:true});
 await page.goto(url);
 await waitForSaveStatus(page,'saved');
 await killFirstSlime(page);
 assert.match(await page.locator('#form').textContent(),/ชนะ 0/);
 assert.match(await page.locator('#log').textContent(),/ไม่ได้รับรางวัลชัยชนะ/);
 assert.equal(await page.evaluate(key=>localStorage.getItem(key),saveKey),raw);
 await capture(page,'rejected-victory');
}
async function rejectedPickup(context){
 const page=await context.newPage();
 const bag={...legacy.bag,shard:Number.MAX_SAFE_INTEGER};
 await addFixture(page,{raw:JSON.stringify({...legacy,kills:1,bag}),controlledFrames:true,fixedRandom:true});
 await page.goto(url);
 await waitForSaveStatus(page,'saved');
 await killFirstSlime(page);
 const afterVictory=await readSave(page);
 assert.equal(afterVictory.kills,2);
 await moveRight(page,230);
 const messages=await page.evaluate(()=>window.zenTestMessages);
 assert.ok(messages.some(msg=>/ยังเก็บ .* ไม่ได้/.test(msg)),JSON.stringify(messages));
 assert.ok(messages.every(msg=>!/เก็บ .* แล้ว/.test(msg)),JSON.stringify(messages));
 assert.deepEqual(await readSave(page),afterVictory);
}
async function timer(context){
 for(const rate of [20,60]){
  const page=await context.newPage();
  await addFixture(page,{controlledFrames:true});
  await page.goto(url);
  await waitForSaveStatus(page,'saved');
  const timerText=()=>page.locator('#timer').textContent();
  await advance(page,1000,1000/rate);
  assert.equal(await timerText(),'5:00','idle before first action');
  await activate(page,'#dodge');
  await advance(page,10000,1000/rate);
  assert.equal(await timerText(),'4:50',rate+' FPS after 10 elapsed seconds');
  await activate(page,'[data-panel=gear]');
  await advance(page,30000,1000);
  await page.locator('#panel').evaluate(dialog=>new Promise(resolve=>{
   dialog.addEventListener('close',resolve,{once:true});
   dialog.querySelector('#close').click();
  }));
  await advance(page,1000,1000/rate);
  assert.equal(await timerText(),'4:49','menu paused active clock');
  await page.evaluate(()=>window.zenTestVisibility(true));
  await advance(page,40000,1000);
  await page.evaluate(()=>window.zenTestVisibility(false));
  await advance(page,1000,1000/rate);
  assert.equal(await timerText(),'4:48','hidden tab paused active clock');
  await advance(page,287000,1000);
  assert.equal(await timerText(),'0:01');
  await advance(page,1000,1000/rate);
  assert.equal(await timerText(),'0:00');
  assert.match(await page.locator('#quest').textContent(),/หมดเวลา/);
  await capture(page,'timeout-'+rate+'fps');
  await page.close();
 }
}

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
  await withContext(browser,'F1 raw export and explicit reset',recovery);
  await withContext(browser,'F2 second tab excluded and reloads latest before takeover',singleWriter);
  await withContext(browser,'F3 armor clamp and repeated swaps without healing',armor);
  await withContext(browser,'F5 temporary victory and pickup feedback',temporaryRewards);
  await withContext(browser,'F4/F5 numeric rejection and victory feedback',rejectedReward);
  await withContext(browser,'F4/F5 rejected pickup does not update the saved inventory',rejectedPickup);
  await withContext(browser,'F6 timer at 20/60 FPS with menu/visibility pause and timeout',timer);
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
