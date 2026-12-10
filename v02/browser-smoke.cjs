const assert=require('node:assert/strict');
const {mkdir}=require('node:fs/promises');
const {join}=require('node:path');
const {chromium,devices}=require('playwright');
const url=process.env.ZEN_TEST_URL||'http://127.0.0.1:8765/v02/';
const screenshotDir=process.env.ZEN_SCREENSHOT_DIR;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
  for(const name of ['Desktop','Pixel 7','iPhone 13','Compact touch']){
   const opts=name==='Desktop'?{viewport:{width:1280,height:800}}:
    name==='Compact touch'?{...devices['iPhone 13'],viewport:{width:320,height:568}}:{...devices[name]};
   const ctx=await browser.newContext(opts);const page=await ctx.newPage();const errors=[];
   page.on('pageerror',x=>errors.push(x.message));await page.goto(url);
   await page.waitForFunction(()=>document.querySelector('#level').textContent==='Lv. 1');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   const canvas=page.locator('canvas');await canvas.screenshot({animations:'disabled'});
   if(screenshotDir){
    await mkdir(screenshotDir,{recursive:true});
    const format=name.toLowerCase().replaceAll(' ','-');
    await page.screenshot({path:join(screenshotDir,'chromium-'+format+'.png'),fullPage:true,animations:'disabled'});
   }
   if(name==='Desktop'){
    await page.keyboard.down('d');await page.waitForTimeout(180);await page.keyboard.up('d');
    await page.keyboard.down('Space');
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('zen-system-v02'))?.kills>=1,{},{timeout:8000});
    await page.keyboard.up('Space');
    await page.getByRole('button',{name:'ตลาด NPC'}).click();
    await page.getByRole('button',{name:'ซื้อ 28',exact:true}).click();
    await page.getByRole('button',{name:'ปิด'}).click();
    await page.getByRole('button',{name:'อุปกรณ์',exact:true}).click();
    await page.getByRole('button',{name:'สวมใส่',exact:true}).click();
    assert.equal(await page.locator('#weapon').textContent(),'ธนูจันทร์');
    await page.reload();await page.waitForFunction(()=>document.querySelector('#weapon').textContent==='ธนูจันทร์');
    await page.getByRole('link',{name:'กลับ V0.1'}).click();
    await page.getByText('Prototype 0.1',{exact:false}).waitFor();
   }else{
    const stick=await page.locator('#stick').boundingBox();
    const attack=await page.locator('#attack').boundingBox();
    const skill=await page.locator('#skill').boundingBox();
    const dodge=await page.locator('#dodge').boundingBox();
    for(const box of [stick,attack,skill,dodge])assert.ok(box.width>=44&&box.height>=44);
    assert.ok(stick.x+stick.width<Math.min(attack.x,skill.x,dodge.x));
    const client=await ctx.newCDPSession(page);
    // Keep moving above the dead zone without running past the first enemy
    // before the three starter-sword hits can land.
    const movement={x:stick.x+stick.width/2+6,y:stick.y+stick.height/2,id:1};
    const strike={x:attack.x+attack.width/2,y:attack.y+attack.height/2,id:2};
    try{
     await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[movement]});
     await page.waitForFunction(()=>document.querySelector('#knob').style.transform!=='');
     await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[movement,strike]});
     await page.waitForFunction(()=>JSON.parse(localStorage.getItem('zen-system-v02'))?.kills>=1,{},{timeout:8000});
     assert.notEqual(await page.locator('#knob').evaluate(knob=>knob.style.transform),'');
    }finally{await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
    await page.locator('#skill').tap();
    await page.waitForFunction(()=>/ [1-7]$/.test(document.querySelector('#skill').textContent));
    await page.locator('#dodge').tap();
    await page.waitForFunction(()=>/ [12]$/.test(document.querySelector('#dodge').textContent));
    await page.getByRole('button',{name:'ตลาด NPC'}).tap();
    await page.getByRole('heading',{name:'ตลาด NPC'}).waitFor();
    await page.getByRole('button',{name:'ปิด'}).tap();
    assert.equal(await page.locator('dialog').evaluate(d=>d.open),false);
   }
   assert.deepEqual(errors,[]);await ctx.close();console.log('PASS Chromium '+name);
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
