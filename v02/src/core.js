// Pure local simulation. No browser, network or storage side effects.
export const SAVE_KEY = 'zen-system-v02';
export const TYPES = ['sword', 'bow', 'spear', 'staff', 'armor', 'charm'];
export const NAMES = {sword:'ดาบ', bow:'ธนู', spear:'หอก', staff:'คทา', armor:'ชุดเกราะ', charm:'เครื่องประดับ'};
export const RARITIES = ['ธรรมดา', 'หายาก', 'มหากาพย์'];
export const COLORS = ['#c2d3d2', '#69e6bb', '#cf9cff'];
export const slotFor = type => type === 'armor' ? 'armor' : type === 'charm' ? 'charm' : 'weapon';
export function item(type, level=1n, rarity=0, id='starter-'+type) {return {id,type,level,rarity};}
export function initialState() {
  const inventory = TYPES.map(t => item(t));
  return {version:2, revision:0, lv:1n, xp:0n, gold:30n, wave:1n, kills:0n,
    inventory, equipped:{weapon:'starter-sword',armor:'starter-armor',charm:'starter-charm'},
    nextId:1, processed:[]};
}
export const needXP = s => s.lv * 20n;
export const evolution = s => (s.lv-1n)/10n;
export const findEquipped = (s,slot) => s.inventory.find(i=>i.id===s.equipped[slot]);
export function stats(s) {
  const w=findEquipped(s,'weapon'), a=findEquipped(s,'armor'), c=findEquipped(s,'charm');
  const bonus=i=>i ? i.level*BigInt(i.rarity+1) : 0n;
  return {maxHP:80n+s.lv*20n+bonus(a)*12n, attack:8n+s.lv*4n+bonus(w)*5n+bonus(c)*2n,
    defense:s.lv+bonus(a)*2n, weapon:w?.type || 'sword'};
}
export function gainXP(s, amount) {
  s.xp += amount;
  // Sum of arithmetic level costs, using a binary search instead of one loop per level.
  let lo=0n, hi=1n;
  const cost=n=>20n*(n*s.lv+n*(n-1n)/2n);
  while(cost(hi)<=s.xp) hi*=2n;
  while(lo+1n<hi) {const mid=(lo+hi)/2n;if(cost(mid)<=s.xp)lo=mid;else hi=mid;}
  s.xp-=cost(lo);s.lv+=lo;return lo;
}
export function makeLoot(s, rng=Math.random, type) {
  const r=rng(), rarity=r>.96?2:r>.67?1:0;
  return item(type || TYPES[Math.floor(rng()*TYPES.length)], s.wave, rarity, 'loot-'+s.nextId++);
}
export function reward(s, enemyLevel, boss=false, rng=Math.random) {
  s.kills++;s.gold+=enemyLevel*(boss?15n:5n);
  const levels=gainXP(s,enemyLevel*(boss?40n:12n));
  let drop=null;
  if((boss||rng()<.6)&&s.inventory.length<80){drop=makeLoot(s,rng);s.inventory.push(drop);}
  if(s.kills%5n===0n)s.wave++;
  return {levels,drop};
}
export const buyPrice = i => i.level*BigInt(i.rarity+1)*20n;
export const sellPrice = i => i.level*BigInt(i.rarity+1)*5n;
export function marketStock(s) {return TYPES.map(t=>item(t,s.lv,1,`shop-${t}-${s.lv}`));}
export function command(s, cmd) {
  if(!cmd || typeof cmd.id!=='string' || !cmd.id || cmd.id.length>120)return {ok:false,message:'คำสั่งไม่ถูกต้อง'};
  if(s.processed.includes(cmd.id))return {ok:false,message:'คำสั่งนี้ทำแล้ว'};
  const i=s.inventory.find(x=>x.id===cmd.itemId);
  let message='';
  if(cmd.type==='equip') {
    if(!i||i.level>s.lv)return {ok:false,message:'เลเวลยังไม่ถึง'};
    s.equipped[slotFor(i.type)]=i.id;message='สวมใส่'+NAMES[i.type];
  } else if(cmd.type==='sell') {
    if(!i)return {ok:false,message:'ไม่พบไอเทม'};
    if(Object.values(s.equipped).includes(i.id))return {ok:false,message:'ถอดหรือเปลี่ยนชิ้นที่สวมก่อนขาย'};
    s.gold+=sellPrice(i);s.inventory=s.inventory.filter(x=>x.id!==i.id);message='ขายให้ NPC แล้ว';
  } else if(cmd.type==='buy') {
    const offer=marketStock(s).find(x=>x.id===cmd.itemId);
    if(!offer)return {ok:false,message:'ข้อเสนอหมดอายุ กรุณาเปิดตลาดใหม่'};
    if(s.inventory.length>=80)return {ok:false,message:'กระเป๋าเต็ม 80 ชิ้น'};
    if(s.gold<buyPrice(offer))return {ok:false,message:'ทองไม่พอ'};
    s.gold-=buyPrice(offer);s.inventory.push({...offer,id:'bought-'+s.nextId++});message='ซื้อจาก NPC แล้ว';
  } else return {ok:false,message:'ไม่รองรับคำสั่ง'};
  s.processed.push(cmd.id);s.processed=s.processed.slice(-64);return {ok:true,message};
}
export function encode(s){return JSON.stringify(s,(_,v)=>typeof v==='bigint'?v.toString():v);}
const dec=v=>typeof v==='string' && /^(0|[1-9]\d{0,1023})$/.test(v);
export function decode(raw) {
  if(typeof raw!=='string'||raw.length>200000)throw Error('ขนาดไฟล์เซฟไม่ถูกต้อง');
  const a=JSON.parse(raw);
  if(!a||typeof a!=='object'||Array.isArray(a))throw Error('รูปแบบเซฟไม่ถูกต้อง');
  if(a.version!==2||!Number.isSafeInteger(a.revision)||a.revision<0)throw Error('รุ่นเซฟไม่รองรับ');
  const s=initialState();s.revision=a.revision;
  for(const k of ['lv','xp','gold','wave','kills']){if(!dec(a[k]))throw Error('ตัวเลขเซฟไม่ถูกต้อง');s[k]=BigInt(a[k]);}
  if(s.lv<1n||s.wave<1n||s.xp>=needXP(s))throw Error('สถานะเซฟไม่ถูกต้อง');
  if(!Array.isArray(a.inventory)||a.inventory.length<1||a.inventory.length>80)throw Error('กระเป๋าไม่ถูกต้อง');
  s.inventory=a.inventory.map(i=>{
    if(!i||typeof i.id!=='string'||!/^[a-zA-Z0-9-]{1,100}$/.test(i.id)||!TYPES.includes(i.type)||!dec(i.level)||BigInt(i.level)<1n||![0,1,2].includes(i.rarity))throw Error('ไอเทมไม่ถูกต้อง');
    return item(i.type,BigInt(i.level),i.rarity,i.id);
  });
  if(new Set(s.inventory.map(i=>i.id)).size!==s.inventory.length)throw Error('ID ซ้ำ');
  s.equipped={};
  for(const slot of ['weapon','armor','charm']){
    const i=s.inventory.find(i=>i.id===a.equipped?.[slot]);
    if(!i||slotFor(i.type)!==slot||i.level>s.lv)throw Error('อุปกรณ์ที่สวมไม่ถูกต้อง');s.equipped[slot]=i.id;
  }
  if(!Number.isSafeInteger(a.nextId)||a.nextId<1||a.nextId>=Number.MAX_SAFE_INTEGER)throw Error('ID ไม่ถูกต้อง');
  const numbered=s.inventory.filter(i=>/^(loot|bought)-\d+$/.test(i.id));
  if(numbered.some(i=>BigInt(i.id.split('-')[1])>=BigInt(a.nextId)))throw Error('ตัวนับ ID ไม่ถูกต้อง');
  s.nextId=a.nextId;
  if(!Array.isArray(a.processed)||a.processed.length>64||a.processed.some(x=>typeof x!=='string'||!x||x.length>120))throw Error('ประวัติคำสั่งไม่ถูกต้อง');
  s.processed=[...a.processed];return s;
}
export function format(n) {
  const str=String(n); if(str.length<=6)return Number(str).toLocaleString('en-US');
  const unit=['','K','M','B','T'];const tier=Math.floor((str.length-1)/3);
  return tier<unit.length?str.slice(0,str.length-tier*3)+'.'+str.slice(str.length-tier*3,str.length-tier*3+1)+unit[tier]:str.slice(0,3)+'e'+(str.length-3);
}
export const fraction=(n,d)=>Number(n*10000n/(d||1n))/10000;
export const rescaleHP=(hp,oldMax,newMax)=>{const scaled=hp*newMax/oldMax;return hp>0n&&scaled<1n?1n:scaled;};
