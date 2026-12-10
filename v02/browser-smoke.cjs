const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const url=process.env.ZEN_TEST_URL||'http://127.0.0.1:8765/v02/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
  for(const name of ['Desktop','Pixel 7','iPhone 13']){
   const opts=name==='Desktop'?{viewport:{width:1280,height:800}}:{...devices[name]};
   const ctx=await browser.newContext(opts);const page=await ctx.newPage();const errors=[];
   page.on('pageerror',x=>errors.push(x.message));await page.goto(url);
   await page.waitForFunction(()=>document.querySelector('#level').textContent==='Lv. 1');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   const canvas=page.locator('canvas');await canvas.screenshot({animations:'disabled'});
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
    const box=await page.locator('#stick').boundingBox(), client=await ctx.newCDPSession(page);
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width-10,y:box.y+box.height/2}]});
    await page.waitForFunction(()=>document.querySelector('#knob').style.transform!=='');
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await page.getByRole('button',{name:'โจมตี'}).tap();
    await page.getByRole('button',{name:'ตลาด NPC'}).tap();
    await page.getByRole('heading',{name:'ตลาด NPC'}).waitFor();
    await page.getByRole('button',{name:'ปิด'}).tap();
    assert.equal(await page.locator('dialog').evaluate(d=>d.open),false);
   }
   assert.deepEqual(errors,[]);await ctx.close();console.log('PASS Chromium '+name);
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
