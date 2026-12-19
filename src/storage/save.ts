import type {BattleStats,Game} from '../engine/types'
import {B,items,monsters,regions} from '../data/catalog'
import {attributes,playerStats,monsterStats,requiredEXP} from '../engine/stats'
import {idx,inBounds,portalKey} from '../engine/map'
let dbPromise:Promise<IDBDatabase>|undefined
function db(){return dbPromise??=new Promise((resolve,reject)=>{const req=indexedDB.open('fantasy-rpg-v1',1);req.onupgradeneeded=()=>req.result.createObjectStore('slots',{keyPath:'id'});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
export async function listSlots():Promise<Game[]>{const d=await db();return new Promise((ok,no)=>{const req=d.transaction('slots').objectStore('slots').getAll();req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error)})}
export async function saveSlot(g:Game,expected?:number){const d=await db();return new Promise<void>((ok,no)=>{const tx=d.transaction('slots','readwrite'),store=tx.objectStore('slots');tx.oncomplete=()=>ok();tx.onerror=()=>no(tx.error);tx.onabort=()=>no(tx.error??Error('다른 탭에서 저장 데이터가 변경되었습니다'));const req=store.get(g.id);req.onsuccess=()=>{if(expected!==undefined&&req.result?.revision!==expected){tx.abort();return}store.put(g)}})}
export async function deleteSlot(id:string){const d=await db();return new Promise<void>((ok,no)=>{const tx=d.transaction('slots','readwrite');tx.objectStore('slots').delete(id);tx.oncomplete=()=>ok();tx.onerror=()=>no(tx.error)})}
function check(ok:unknown,msg:string):asserts ok{if(!ok)throw Error('저장 데이터 오류: '+msg)}
const int=(x:unknown,min:number,max=Number.MAX_SAFE_INTEGER)=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=min&&x<=max
function validBattleStats(s:BattleStats){return !!s&&[s.dealt,s.received,s.attacks,s.hits,s.criticals,s.potions,s.healed].every(n=>int(n,0))&&s.criticals<=s.hits&&s.hits<=s.attacks&&(s.partial===undefined||typeof s.partial==='boolean')&&(!s.last||(['player','monster'].includes(s.last.actor)&&['hit','critical','miss','heal'].includes(s.last.kind)&&int(s.last.amount,0)))}
const legacyItems:Record<string,string>={dagger:'sword',greatsword:'sword',leather:'cloth',chain:'cloth',plate:'cloth',orange:'red',clear:'red'}
function migrate(input:unknown):unknown{
 if(!input||typeof input!=='object'||(input as {version?:number}).version!==1)return input
 const g=structuredClone(input) as any
 g.version=2;g.allocation={str:0,dex:0,agi:0,con:0};g.points=g.lv-1
 g.gear=g.gear.filter((e:any)=>items[legacyItems[e.item]??e.item]?.kind==='equipment').map((e:any)=>({id:e.id,item:legacyItems[e.item]??e.item,enh:e.enh,hit:0,hp:0,source:e.source,locked:e.locked}))
 delete g.equip.shield
 for(const [slot,id] of Object.entries(g.equip))if(!g.gear.some((e:any)=>e.id===id))delete g.equip[slot]
 // Preserve surviving equipment and grant only missing starter slots.
 for(const item of ['sword','cloth','legs','helmet','gloves','boots']){
  const slot=items[item].slot!;if(!g.equip[slot]){const id='e'+ ++g.serial;g.gear.push({id,item,enh:0,hit:0,hp:0,source:'start',locked:false});g.equip[slot]=id}
 }
 const stack:Record<string,number>={};for(const [id,n] of Object.entries(g.stack)){const k=legacyItems[id]??id;if(items[k]?.kind==='consumable')stack[k]=(stack[k]??0)+Number(n)}
 // Deleted scrolls are converted at their old sale value; no conversion of obsolete shields.
 g.gold+=(g.stack.enhance_w??0)*500+(g.stack.enhance_a??0)*250;g.stack=stack
 if(g.map){for(const c of [...g.map.cells,...Object.values(g.map.seen)] as any[])if(c?.kind==='MONSTER')c.mob.hp=Math.min(c.mob.hp,monsterStats(c.mob).maxHP)}
 if(g.battle){const b=g.battle;const turn=b.queue?.[0]==='monster'?'monster':'player';g.battle={turn,round:1,initiative:turn==='player'?{player:20,monster:1}:{player:1,monster:20},potionUsed:false,target:b.target,command:null,stats:b.stats}}
 if(g.battleReport){const loot:Record<string,number>={};for(const [id,n] of Object.entries(g.battleReport.loot)){const k=legacyItems[id]??id;if(items[k])loot[k]=(loot[k]??0)+Number(n)}g.battleReport.loot=loot}
 g.hp=Math.min(g.hp,playerStats(g).maxHP)
 return g
}
export function validateGame(input:unknown):Game{
 check(input&&typeof input==='object','형식');const g=structuredClone(migrate(input)) as Game
 check(g.version===2,'버전');check(typeof g.id==='string'&&typeof g.name==='string'&&g.name.length>0,'캐릭터')
 check(int(g.lv,1)&&int(g.exp,0)&&g.exp<requiredEXP(g.lv)&&int(g.hp,1)&&int(g.gold,0),'능력치')
 check(g.allocation&&attributes.every(k=>int(g.allocation[k],0))&&int(g.points,0)&&attributes.reduce((n,k)=>n+g.allocation[k],0)+g.points===g.lv-1,'능력치 분배');
 check(int(g.rng,1,0xffffffff)&&int(g.serial,0)&&int(g.revision,0),'난수/리비전')
 check(Array.isArray(g.gear)&&g.stack&&g.equip&&g.settings&&typeof g.settings.detail==='boolean','인벤토리')
 check(g.settings.skipBattleReport===undefined||typeof g.settings.skipBattleReport==='boolean','결과 화면 설정')
 if(g.battleReport!==undefined){const r=g.battleReport;check(r&&!g.battle&&['victory','death','return'].includes(r.outcome)&&Object.hasOwn(monsters,r.enemy)&&Object.hasOwn(B.grades,r.grade)&&int(r.lv,1)&&validBattleStats(r.stats)&&int(r.expDelta,-Number.MAX_SAFE_INTEGER)&&int(r.gold,0)&&int(r.levelUps,0)&&r.loot&&typeof r.loot==='object'&&!Array.isArray(r.loot)&&Object.entries(r.loot).every(([id,q])=>Object.hasOwn(items,id)&&int(q,1)),'전투 결과')}
 const ids=new Set<string>();for(const e of g.gear){const d=items[e.item];check(d?.kind==='equipment'&&typeof e.id==='string'&&!ids.has(e.id)&&int(e.enh,0)&&typeof e.locked==='boolean'&&['start','shop','drop'].includes(e.source),'장비');check(int(e.hit,0)&&int(e.hp,0)&&(d.slot==='weapon'?e.hp===0:e.hit===0)&&(e.source==='drop'||e.hit===0&&e.hp===0),'추가 능력치');ids.add(e.id)}
 for(const [k,n] of Object.entries(g.stack))check(items[k]?.kind==='consumable'&&int(n,1),'스택')
 for(const [slot,id]of Object.entries(g.equip)){const e=g.gear.find(x=>x.id===id);check(e&&items[e.item].slot===slot,'착용 참조')}
 check(g.hp<=playerStats(g).maxHP,'현재 HP')
 const r=regions[g.region];check(r&&int(g.floor,r.kind==='dungeon'?1:0,r.kind==='dungeon'?r.spawns.length:0),'지역')
 check(Array.isArray(g.portals)&&new Set(g.portals).size===g.portals.length,'포탈 목록');for(const key of g.portals){const [id,f]=key.split(':');const p=regions[id];check(p&&p.kind!=='town'&&key===portalKey(id,Number(f))&&int(Number(f),p.kind==='dungeon'?1:0,p.kind==='dungeon'?p.spawns.length:0),'포탈 ID')}
 if(r.kind==='town'){check(g.map===null&&g.battle===null,'마을 상태')}
 else{const m=g.map;const size=r.kind==='field'?B.fieldSize:B.dungeonSize;check(m&&m.w===size&&m.h===size&&Array.isArray(m.cells)&&m.cells.length===size*size&&m.pos&&int(m.pos.x,0,size-1)&&int(m.pos.y,0,size-1)&&inBounds(m,m.pos),'맵')
 const mobIds=new Set<string>();for(const c of m.cells){if(!c)continue;check(['EXIT','STAIRS','PORTAL','NPC','MONSTER','CHEST'].includes(c.kind),'객체');if(c.kind==='EXIT')check(r.exits[c.dir]===c.to&&g.floor<=1,'출입구');if(c.kind==='STAIRS')check(r.kind==='dungeon'&&Math.abs(c.to-g.floor)===1&&int(c.to,1,r.spawns.length),'계단');if(c.kind==='PORTAL')check(c.key===portalKey(g.region,g.floor),'포탈');if(c.kind==='MONSTER'){const a=c.mob;check(a&&monsters[a.def]&&B.grades[a.grade]&&!mobIds.has(a.id)&&int(a.lv,1)&&a.lv===monsters[a.def].baseLevel+r.bonus+B.grades[a.grade].lv&&int(a.hp,1,monsterStats(a).maxHP),'몬스터');mobIds.add(a.id)}}
 check(m.seen&&typeof m.seen==='object'&&Object.keys(m.seen).every(x=>int(Number(x),0,size*size-1)),'시야')
 if(m.visited!==undefined)check(Array.isArray(m.visited)&&new Set(m.visited).size===m.visited.length&&m.visited.every(i=>int(i,0,size*size-1)&&Object.hasOwn(m.seen,i)),'방문 기록')
 if(g.battle){const b=g.battle;
 // Older v2 battles already rolled initiative; preserve their turn and do not grant another opening strike.
 if(b.potionUsed===undefined){b.potionUsed=b.turn==='player'&&b.stats?.last?.actor==='player'&&b.stats.last.kind==='heal';if(b.potionUsed&&b.command?.kind==='potion')b.command=null;if(b.initiative&&b.initiative.monster>b.initiative.player&&b.turn==='player'&&b.round>1)b.round--}
 const cell=m.cells[b.target]
 const opening=b.initiative===null&&cell?.kind==='MONSTER'&&!monsters[cell.mob.def].aggressive&&b.turn==='player'&&b.round===1
 const contested=!!b.initiative&&int(b.initiative.player,1,20)&&int(b.initiative.monster,1,20)&&b.initiative.player!==b.initiative.monster
 check(b.target===idx(m,m.pos)&&cell?.kind==='MONSTER'&&['player','monster'].includes(b.turn)&&int(b.round,1)&&typeof b.potionUsed==='boolean'&&(opening||contested),'전투 차례');if(b.stats!==undefined)check(validBattleStats(b.stats),'전투 통계');if(b.command){const c=b.command;check(b.turn==='player'&&(c.kind==='attack'?c.remaining===1:c.kind==='potion'?!b.potionUsed&&!!B.potions[c.item as keyof typeof B.potions]&&g.stack[c.item]>0:c.kind==='return'&&g.stack.return>0),'전투 명령')}}
 }
 return structuredClone(g)
}
export function download(g:Game){const u=URL.createObjectURL(new Blob([JSON.stringify(g,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='fantasy-'+g.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
