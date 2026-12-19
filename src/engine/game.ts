import {B,items,monsters,regions,commonLoot,gradeLoot,uniqueLoot} from '../data/catalog'
import {chance,integer,roll,rolls,total} from './dice'
import {armorDR,enhancementChance,hitBonus,integerSafe,levelDamage,maxHP,monsterStats,playerStats,requiredEXP} from './stats'
import {DELTA,enter,idx,inBounds,opposite,reveal} from './map'
import type {Actor,BattleAction,BattleReport,BattleStats,Dir,Game,Gear,Log,Loot,Mob,Result,Slot,Stats} from './types'
export type Command=
 |{kind:'move',dir:Dir}|{kind:'exit',dir:Dir}
 |{kind:'attack',count:1}|{kind:'potion',item:string}|{kind:'return',destination:string}
 |{kind:'step'}|{kind:'stop'}
 |{kind:'equip',id:string}|{kind:'unequip',slot:Slot}|{kind:'enhance',id:string}
 |{kind:'buy',item:string,count:number}|{kind:'sellGear',ids:string[]}|{kind:'sellStack',item:string,count:number}
 |{kind:'lock',id:string}|{kind:'discardGear',id:string}|{kind:'discardStack',item:string,count:number}
 |{kind:'detail',value:boolean}|{kind:'skipBattleReport',value:boolean}|{kind:'ackBattleReport'}
export const log=(l:Log[],text:string,detail=false)=>l.push({text,detail})
export function addItem(g:Game,id:string,count:number,source:Gear['source']='drop'){
 const d=items[id];if(!d)throw Error('아이템 정의 오류');if(!Number.isInteger(count)||count<1)throw Error('수량 오류')
 if(d.kind==='equipment'){for(let i=0;i<count;i++){g.gear.push({id:'e'+ ++g.serial,item:id,enh:0,str:source==='drop'&&d.strSides?integer(g,d.strSides)-1:0,ap:source==='drop'&&d.apSides?integer(g,d.apSides)-1:0,source,locked:false})}}
 else g.stack[id]=integerSafe((g.stack[id]??0)+count)
}
function consume(g:Game,id:string,n=1){if(!Number.isSafeInteger(n)||n<1||(g.stack[id]??0)<n)throw Error('아이템 수량 부족');g.stack[id]-=n;if(!g.stack[id])delete g.stack[id]}
export function newGame(name:string,seed:number,id:string):Game{
 const g:Game={version:1,id,name:name.trim()||'모험가',revision:0,rng:seed>>>0||1,serial:0,lv:1,exp:0,hp:maxHP(1,B.baseCON),gold:0,gear:[],stack:{},equip:{},region:'START_TOWN',floor:0,map:null,battle:null,portals:[],settings:{detail:false}}
 addItem(g,'dagger',1,'start');addItem(g,'cloth',1,'start');g.equip.weapon=g.gear[0].id;g.equip.body=g.gear[1].id;addItem(g,'red',10,'start');addItem(g,'return',3,'start');return g
}
export function applyLoot(g:Game,l:Log[],tables:Loot[][],mult=1,obtained?:Record<string,number>){
 for(const table of tables)for(const entry of table){const p=Math.min(10000,entry.rate*mult);const ok=chance(g,p);log(l,`${items[entry.item].name} 드롭 ${p/100}%: ${ok?'성공':'실패'}`,true);if(ok){const n=roll(g,entry.qty);addItem(g,entry.item,n);if(obtained)obtained[entry.item]=integerSafe((obtained[entry.item]??0)+n);log(l,`${items[entry.item].name} ×${n} 획득`)}}
}
function gainExp(g:Game,n:number,l:Log[]){g.exp=integerSafe(g.exp+n);while(g.exp>=requiredEXP(g.lv)){g.exp-=requiredEXP(g.lv);g.lv=integerSafe(g.lv+1);g.hp=maxHP(g.lv,B.baseCON);log(l,`레벨 업! Lv.${g.lv} · HP 전량 회복`)}}
export function getMob(g:Game){const c=g.battle&&g.map?.cells[g.battle.target];if(c&&c.kind==='MONSTER')return c.mob;return null}
function emptyBattleStats(partial=false):BattleStats{return {dealt:0,received:0,attacks:0,hits:0,criticals:0,potions:0,healed:0,partial}}
function report(g:Game,m:Mob,outcome:BattleReport['outcome'],expDelta=0,gold=0,loot:Record<string,number>={},levelUps=0){if(!g.settings.skipBattleReport)g.battleReport={outcome,enemy:m.def,grade:m.grade,lv:m.lv,stats:{...(g.battle?.stats??emptyBattleStats(true))},expDelta,gold,loot,levelUps}}
export function startBattle(g:Game,index:number,l:Log[]){const c=g.map?.cells[index];if(c?.kind!=='MONSTER')throw Error('전투 대상 오류');const d=monsters[c.mob.def];const threshold=B.apThresholdBase+roll(g,B.apThresholdDice);g.battle={threshold,tick:0,pAP:d.aggressive?0:threshold,mAP:0,queue:d.aggressive?[]:['player'],first:!d.aggressive,target:index,command:null,stats:emptyBattleStats()};l.push({text:`${d.name} Lv.${c.mob.lv}와 전투 시작`,color:c.mob.grade});log(l,`행동 기준 AP ${threshold}`,true)}
export function resolveAttack(g:{rng:number},attacker:Stats,defender:Stats){
 const natural=integer(g,20),hit=natural===20||natural!==1&&natural+hitBonus(attacker.lv,defender.lv)>=defender.ac
 if(!hit)return {natural,bonus:hitBonus(attacker.lv,defender.lv),ac:defender.ac,dr:defender.dr,critical:false,hit:false,damage:0,raw:0,weapon:[] as number[],strength:[] as number[]}
 const critical=natural===20,n=critical?2:1
 const weapon=rolls(g,[attacker.dice[0]*n,attacker.dice[1]]),strength=rolls(g,[n,attacker.str])
 const raw=integerSafe(total(weapon)+total(strength)+levelDamage(attacker.lv)+attacker.enh)
 return {natural,bonus:hitBonus(attacker.lv,defender.lv),ac:defender.ac,dr:defender.dr,critical,hit:true,damage:Math.max(1,raw-defender.dr),raw,weapon,strength}
}
function victory(g:Game,l:Log[]){const m=getMob(g)!;const grade=B.grades[m.grade];const def=monsters[m.def],r=regions[g.region]
 const half=BigInt(grade.reward*2);const exp=integerSafe(Number(BigInt(m.lv)*BigInt(B.killExpFactor)*half/2n)),gold=integerSafe(Number(BigInt(m.lv)*BigInt(roll(g,B.goldDice))*half/2n))
 const levelBefore=g.lv,loot:Record<string,number>={};g.gold=integerSafe(g.gold+gold);l.push({text:`${def.name} 처치 · EXP +${exp} · 골드 +${gold}`,color:m.grade});gainExp(g,exp,l)
 applyLoot(g,l,[commonLoot,r.loot,def.loot,gradeLoot[m.grade],...(m.unique?[uniqueLoot]:[])],grade.drop,loot)
 report(g,m,'victory',exp,gold,loot,g.lv-levelBefore)
 g.map!.cells[g.battle!.target]=null;g.battle=null;reveal(g.map!)
}
function death(g:Game,l:Log[]){const req=requiredEXP(g.lv),loss=Math.min(g.exp,Number(BigInt(req)*BigInt(B.deathLossPercent)/100n));g.exp-=loss;report(g,getMob(g)!,'death',-loss);log(l,`사망 · EXP -${loss} · 새벽섬 마을에서 부활`);enter(g,'START_TOWN',0);g.hp=maxHP(g.lv,B.baseCON)}
export function destinations(g:Game){return [...Object.values(regions).filter(r=>r.kind==='town').map(r=>({key:r.id+':0',name:r.name})),...g.portals.map(key=>{const [id,f]=key.split(':');return {key,name:regions[id].name+(Number(f)?' B'+f+'F':'')+' 포탈'}})]}
function returnTo(g:Game,destination:string,l:Log[]){if(!destinations(g).some(x=>x.key===destination))throw Error('등록되지 않은 귀환 위치');const [id,f]=destination.split(':');consume(g,'return');if(g.battle)report(g,getMob(g)!,'return');enter(g,id,Number(f),regions[id].kind==='town'?undefined:{kind:'portal'});if(regions[id].kind==='town')g.hp=maxHP(g.lv,B.baseCON);log(l,`${regions[id].name}(으)로 귀환`)}
function potion(g:Game,item:string,l:Log[]){const d=B.potions[item as keyof typeof B.potions];if(!d)throw Error('회복 물약이 아닙니다');const mh=maxHP(g.lv,B.baseCON);if(g.hp>=mh)throw Error('HP가 가득 찼습니다');consume(g,item);const percent=B.potionBasePercent[item as keyof typeof B.potionBasePercent]+roll(g,d),amt=Math.min(mh-g.hp,Math.max(1,Number(BigInt(mh)*BigInt(percent)/100n)));g.hp+=amt;if(g.battle){const stats=g.battle.stats??=emptyBattleStats(true);stats.potions=integerSafe(stats.potions+1);stats.healed=integerSafe(stats.healed+amt);stats.last={actor:'player',kind:'heal',amount:amt}}l.push({text:`${items[item].name} · HP +${amt}`,...(g.battle?{combat:{actor:'player',kind:'heal',amount:amt} as const}:{})});log(l,`최종 회복률 ${percent}%`,true)}
export function isPlayerTurn(g:Game){const b=g.battle;return !!b&&!b.command&&b.queue[0]==='player'&&b.pAP>=b.threshold}
function submit(g:Game,cmd:BattleAction){const b=g.battle!;if(!isPlayerTurn(g))throw Error('플레이어 행동 차례가 아닙니다');if(b.first&&cmd.kind==='return')throw Error('비선공 몬스터와의 첫 행동으로 귀환할 수 없습니다');b.command=cmd}
export function advanceBattle(g:Game,l:Log[],tickFrame=false){
 const b=g.battle;if(!b)throw Error('전투 중이 아닙니다');if(isPlayerTurn(g))throw Error('플레이어 행동을 선택하세요');const m=getMob(g);if(!m)throw Error('몬스터 없음')
 // Existing queued action must be processed before another tick is rolled.
 while(!b.queue.length){const pg=Math.max(1,roll(g,B.apTickDice)+playerStats(g).ap),mg=Math.max(1,roll(g,B.apTickDice)+monsterStats(m).ap);b.tick++;b.pAP+=pg;b.mAP+=mg;log(l,`Tick ${b.tick}: AP P ${b.pAP} (+${pg}), M ${b.mAP} (+${mg}) / ${b.threshold}`,true)
 const queue:Actor[]=[];if(b.pAP>=b.threshold)queue.push('player');if(b.mAP>=b.threshold)queue.push('monster')
 if(queue.length===2&&(b.mAP>b.pAP||b.mAP===b.pAP&&integer(g,2)===2))queue.reverse();b.queue=queue
 // A UI frame ends after a single real tick, including a newly ready queue.
 // The following frame processes its first actor without rolling again.
 if(tickFrame)return
 }
 const stats=b.stats??=emptyBattleStats(true);const actor=b.queue[0],cmd=b.command;if(actor==='player'&&!cmd)throw Error('플레이어 행동을 선택하세요');b.queue.shift();if(actor==='player'&&cmd){b.pAP=0;b.first=false
 if(cmd.kind==='attack'){const a=resolveAttack(g,playerStats(g),monsterStats(m));attackLog(l,'player','플레이어',a);stats.attacks=integerSafe(stats.attacks+1);if(a.hit)stats.hits=integerSafe(stats.hits+1);if(a.critical)stats.criticals=integerSafe(stats.criticals+1);stats.dealt=integerSafe(stats.dealt+Math.min(m.hp,a.damage));stats.last={actor:'player',kind:a.hit?(a.critical?'critical':'hit'):'miss',amount:a.damage};m.hp=Math.max(0,m.hp-a.damage);cmd.remaining--;if(!m.hp){victory(g,l);return}if(cmd.remaining===0)b.command=null}
 else if(cmd.kind==='potion'){potion(g,cmd.item,l);b.command=null}
 else{returnTo(g,cmd.destination,l);return}
 }else{b.mAP=0;const a=resolveAttack(g,monsterStats(m),playerStats(g));attackLog(l,'monster',monsters[m.def].name,a);stats.received=integerSafe(stats.received+Math.min(g.hp,a.damage));stats.last={actor:'monster',kind:a.hit?(a.critical?'critical':'hit'):'miss',amount:a.damage};g.hp=Math.max(0,g.hp-a.damage);if(!g.hp){death(g,l);return}}
}
function attackLog(l:Log[],actor:Actor,name:string,a:ReturnType<typeof resolveAttack>){l.push({text:`${name}: ${a.hit?(a.critical?'치명타 ':'명중 ')+a.damage+' 피해':'빗나감'}`,combat:{actor,kind:a.hit?(a.critical?'critical':'hit'):'miss',amount:a.damage}});log(l,`D20 ${a.natural} + LV차 ${a.bonus} vs AC ${a.ac}; 무기 [${a.weapon}], STR [${a.strength}], DR 전 ${a.raw}, DR ${a.dr}`,true)}
function shop(g:Game){if(regions[g.region].kind!=='town')throw Error('마을에서만 거래 가능합니다')}
function eq(g:Game,id:string){const e=g.gear.find(x=>x.id===id);if(!e)throw Error('장비 없음');return e}
function removeGear(g:Game,id:string){const e=eq(g,id);if(e.locked||Object.values(g.equip).includes(id))throw Error('착용 또는 잠긴 장비');g.gear=g.gear.filter(x=>x.id!==id);return e}
export function equipTo(g:Game,id:string){const e=eq(g,id),d=items[e.item];if(!d.slot)throw Error('착용 불가');if(d.slot==='shield'&&g.equip.weapon&&items[eq(g,g.equip.weapon).item].twoHanded)throw Error('양손 무기 착용 중');if(d.slot==='weapon'&&d.twoHanded)delete g.equip.shield;g.equip[d.slot]=id}
export function compareGear(g:Game,id:string){const copy=structuredClone(g);equipTo(copy,id);return {before:playerStats(g),after:playerStats(copy),shieldRemoved:!!g.equip.shield&&!copy.equip.shield}}
function move(g:Game,dir:Dir,l:Log[]){const m=g.map;if(!m)throw Error('맵 없음');const [dx,dy]=DELTA[dir],p={x:m.pos.x+dx,y:m.pos.y+dy};if(!inBounds(m,p))throw Error('맵 경계');m.visited??=[idx(m,m.pos)];m.pos=p;const i=idx(m,p),c=m.cells[i];reveal(m);log(l,`이동 (${p.x+1}, ${p.y+1})`,true)
 if(!c)return
 if(c.kind==='MONSTER')startBattle(g,i,l)
 if(c.kind==='PORTAL'&&!g.portals.includes(c.key)){g.portals.push(c.key);log(l,'귀환 포탈 등록')}
 if(c.kind==='CHEST'){const r=regions[g.region],gold=(r.bonus+1)*roll(g,B.chestGoldDice);g.gold=integerSafe(g.gold+gold);log(l,`보물상자 · 골드 +${gold}`);applyLoot(g,l,[r.chestLoot]);m.cells[i]=null;reveal(m)}
 if(c.kind==='STAIRS'){const old=g.floor;enter(g,g.region,c.to,{kind:'stairs',from:old});log(l,`B${c.to}F 진입`)}
 if(c.kind==='EXIT')regionExit(g,c.dir,l)
 if(c.kind==='NPC')log(l,c.name)
}
function regionExit(g:Game,dir:Dir,l:Log[]){const to=regions[g.region].exits[dir];if(!to)throw Error('연결되지 않은 방향');const r=regions[to];enter(g,to,r.kind==='dungeon'?1:0,r.kind==='town'?undefined:{kind:'exit',dir:opposite(dir)});if(r.kind==='town')g.hp=maxHP(g.lv,B.baseCON);log(l,`${r.name} 진입`)}
export function dispatch(state:Game,c:Command):Result{
 const g=structuredClone(state),l:Log[]=[];const b=g.battle
 if(g.battleReport&&!['ackBattleReport','detail','skipBattleReport'].includes(c.kind))throw Error('전투 결과를 먼저 확인하세요')
 if(b&& !['attack','potion','return','step','stop','detail','skipBattleReport'].includes(c.kind))throw Error('전투 중에는 사용할 수 없습니다')
 if(!b&&['attack','step','stop'].includes(c.kind))throw Error('전투 중이 아닙니다')
 switch(c.kind){
 case'move':move(g,c.dir,l);break
 case'exit':if(g.map)throw Error('맵에서는 출입구 칸으로 이동하세요');regionExit(g,c.dir,l);break
 case'attack':if(c.count!==1)throw Error('공격은 1회만 가능합니다');submit(g,{kind:'attack',remaining:1});break
 case'potion':if(!(g.stack[c.item]>0)||!B.potions[c.item as keyof typeof B.potions]||g.hp>=maxHP(g.lv,B.baseCON))throw Error('물약을 사용할 수 없습니다');if(b)submit(g,{kind:'potion',item:c.item});else potion(g,c.item,l);break
 case'return':if(!(g.stack.return>0)||!destinations(g).some(x=>x.key===c.destination))throw Error('귀환 불가');if(b)submit(g,{kind:'return',destination:c.destination});else returnTo(g,c.destination,l);break
 case'step':advanceBattle(g,l,true);break
 case'stop':if(b)b.command=null;break
 case'equip':equipTo(g,c.id);log(l,`${items[eq(g,c.id).item].name} 착용`);break
 case'unequip':delete g.equip[c.slot];break
 case'enhance':{const e=eq(g,c.id);const w=items[e.item].slot==='weapon';consume(g,w?'enhance_w':'enhance_a');const p=enhancementChance(e.enh,w);const success=chance(g,p*100);if(success)e.enh=integerSafe(e.enh+1);log(l,`${items[e.item].name} 강화 ${success?'성공':'실패'} · +${e.enh}`);log(l,`강화 성공률 ${p}%`,true);break}
 case'buy':{shop(g);const d=items[c.item];if(!d||!Object.values(regions[g.region].shops).flat().includes(c.item)||!Number.isSafeInteger(c.count)||c.count<1||c.count>10000)throw Error('구매 항목 오류');const cost=integerSafe(d.price*c.count);if(cost>g.gold)throw Error('골드 부족');g.gold-=cost;addItem(g,c.item,c.count,'shop');log(l,`${d.name} ×${c.count} 구매`);break}
 case'sellGear':shop(g);if(new Set(c.ids).size!==c.ids.length||!c.ids.length)throw Error('판매 대상 오류');for(const id of c.ids){const e=removeGear(g,id);g.gold=integerSafe(g.gold+Math.floor(items[e.item].price*B.sellRate));log(l,`${items[e.item].name} 판매`)}break
 case'sellStack':shop(g);consume(g,c.item,c.count);g.gold=integerSafe(g.gold+Math.floor(items[c.item].price*B.sellRate)*c.count);log(l,`${items[c.item].name} ×${c.count} 판매`);break
 case'lock':eq(g,c.id).locked=!eq(g,c.id).locked;break
 case'discardGear':removeGear(g,c.id);break
 case'discardStack':consume(g,c.item,c.count);break
 case'detail':g.settings.detail=c.value;break
 case'skipBattleReport':g.settings.skipBattleReport=c.value;break
 case'ackBattleReport':if(!g.battleReport)throw Error('확인할 전투 결과 없음');delete g.battleReport;break
 }
 g.revision=integerSafe(g.revision+1);return {game:g,logs:l}
}
