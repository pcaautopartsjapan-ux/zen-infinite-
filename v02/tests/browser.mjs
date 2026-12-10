// Optional browser acceptance runner. Requires Playwright and its Chromium binary.
// Run a local server first. No deploy, accounts, remote APIs or real payments.
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const base=process.env.ZEN_TEST_URL||'http://127.0.0.1:8080';
if(!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/?$/.test(base))throw Error('Use a local test server only');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
mkdirSync('evidence/browser',{recursive:true});const results=[];
try{
  for(const viewport of [{width:1440,height:1080},{width:390,height:844},{width:360,height:800},{width:844,height:390}]){
    const mobile=viewport.width<600;
    const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile});const page=await context.newPage();const errors=[];
    page.on('pageerror',e=>errors.push(e.message));await page.goto(base);await page.locator('#resumeButton').click();
    await page.locator('#arena').focus();await page.keyboard.down('Space');await page.waitForTimeout(12000);await page.keyboard.up('Space');
    await page.locator('#inventoryButton').click();await page.getByRole('button',{name:'สวมใส่ ธนู starter-bow',exact:true}).click();await page.locator('#closePanel').click();
    await page.locator('#saveButton').click();await page.getByRole('button',{name:'บันทึกตอนนี้',exact:true}).click();
    const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('zen-system-v02')));assert.equal(before.equipped.weapon,'starter-bow');
    await page.reload();const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('zen-system-v02')));assert.equal(after.lv,before.lv);assert.equal(after.gold,before.gold);assert.equal(after.equipped.weapon,'starter-bow');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no horizontal document overflow');
    await page.screenshot({path:`evidence/browser/${viewport.width}x${viewport.height}.png`,fullPage:true});assert.deepEqual(errors,[]);
    results.push({viewport,status:'PASS_BROWSER_EMULATION',kills:before.kills,errors});await context.close();
  }
  writeFileSync('evidence/browser/results.json',JSON.stringify({browser:browser.version(),physicalAndroid:'NOT VERIFIED',physicalIPhone:'NOT VERIFIED',results},null,2));
}finally{await browser.close();}
