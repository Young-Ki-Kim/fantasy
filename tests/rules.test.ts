import {describe,it,expect} from 'vitest'
import {B,regions,items,monsters,commonLoot,typeLoot,randomGearLoot} from '../src/data/catalog'
import {gradeFrom,hitChance,armorDEF,enhancementChance,playerStats,requiredEXP,monsterStats,monsterAllocation,sellPrice} from '../src/engine/stats'
import {newGame,dispatch,addItem,resolveAttack,advanceBattle,startBattle,isPlayerTurn,applyRandomGear} from '../src/engine/game'
import {enter,idx,opposite,makeMob,reveal} from '../src/engine/map'
import {integer} from '../src/engine/dice'
import {validateGame} from '../src/storage/save'
import type {Game,Grade,Mob,Log} from '../src/engine/types'
const fresh=()=>newGame('검증',12345,'test')
function battle(g:Game,aggressive=false){
 enter(g,'START_FIELD',0);const i=idx(g.map!,g.map!.pos),def=aggressive?'goblin':'hare',m:Mob={id:'testmob',grade:'NORMAL',def,lv:monsters[def].baseLevel,hp:1,unique:false};m.hp=monsterStats(m).maxHP;g.map!.cells[i]={kind:'MONSTER',mob:m};startBattle(g,i,[]);return g
}
describe('GDD 규칙',()=>{
 it('5×5 시야: 중앙 25칸, 모서리 9칸 및 이전 탐사 기록 유지',()=>{
  const g=fresh();enter(g,'START_FIELD',0);const m=g.map!;m.seen={};m.pos={x:10,y:10};reveal(m)
  expect(Object.keys(m.seen)).toHaveLength(25)
  expect(Object.hasOwn(m.seen,idx(m,{x:8,y:8}))).toBe(true)
  expect(Object.hasOwn(m.seen,idx(m,{x:7,y:10}))).toBe(false)
  m.pos={x:0,y:0};reveal(m);expect(Object.keys(m.seen)).toHaveLength(34)
  expect(Object.hasOwn(m.seen,idx(m,{x:2,y:2}))).toBe(true)
  expect(Object.keys(m.seen).every(i=>Number(i)>=0&&Number(i)<m.cells.length)).toBe(true)
 })
 it('전체 지도: 발견/방문 분리, 이동·재진입·이전 v1 저장 호환',()=>{
  const g=fresh();enter(g,'START_FIELD',0);const m=g.map!
  m.pos={x:10,y:10};m.seen={};m.visited=[];reveal(m)
  const start=idx(m,m.pos),next=idx(m,{x:11,y:10})
  expect(m.visited).toEqual([start]);expect(Object.keys(m.seen)).toHaveLength(25)
  m.cells[next]=null;m.cells[start]=null
  const moved=dispatch(g,{kind:'move',dir:'E'}).game
  expect(moved.map!.visited).toEqual([start,next])
  const back=dispatch(moved,{kind:'move',dir:'W'}).game
  expect(back.map!.visited).toEqual([start,next]);expect(validateGame(back)).toEqual(back)
  const invalid=structuredClone(back);invalid.map!.visited=[-1];expect(()=>validateGame(invalid)).toThrow('방문 기록')
  const duplicate=structuredClone(back);duplicate.map!.visited=[start,start];expect(()=>validateGame(duplicate)).toThrow('방문 기록')
  const old=structuredClone(back);delete old.map!.visited
  const restored=validateGame(old);const seen=Object.keys(restored.map!.seen).length
  reveal(restored.map!);expect(restored.map!.visited).toEqual([start]);expect(Object.keys(restored.map!.seen)).toHaveLength(seen)
  enter(restored,'START_FIELD',0);expect(restored.map!.visited).toEqual([idx(restored.map!,restored.map!.pos)])
 })
 it('RULE-01: 2D10 각 층 100조합',()=>{const expected=[[85,12,2,1],[79,15,5,1],[72,22,5,1],[72,18,7,3],[64,26,7,3],[64,21,12,3],[55,30,12,3],[55,24,15,6]];for(let f=0;f<8;f++){const totals={NORMAL:0,ELITE:0,RARE:0,BOSS:0};for(let a=1;a<=10;a++)for(let b=1;b<=10;b++)totals[gradeFrom(a+b,f)]++;expect(Object.values(totals)).toEqual(expected[f])}})
 it('RULE-18~21: 지역 연결·생성·재진입',()=>{const g=fresh();for(const r of Object.values(regions))for(const [d,to] of Object.entries(r.exits))expect(regions[to].exits[opposite(d as any)]).toBe(r.id);enter(g,'START_FIELD',0,{kind:'exit',dir:'S'});const m=g.map!;expect(m.w).toBe(30);expect(m.cells[idx(m,m.pos)]?.kind).toBe('EXIT');expect(Object.keys(m.seen).length).toBeLessThanOrEqual(25);const first=m.id;enter(g,'START_FIELD',0,{kind:'portal'});expect(g.map!.id).not.toBe(first);expect(g.map!.cells[idx(g.map!,g.map!.pos)]?.kind).toBe('PORTAL');for(let i=0;i<100;i++){const a=makeMob(g);expect(a.lv).toBe(monsters[a.def].baseLevel+B.grades[a.grade].lv)}enter(g,'WEST_DUNGEON',7,{kind:'stairs',from:6});expect(g.map!.w).toBe(20);expect(g.map!.cells.filter(c=>c?.kind==='STAIRS')).toHaveLength(1)})
 it('RULE-22/23: 포탈 등록과 귀환',()=>{let g=dispatch(fresh(),{kind:'exit',dir:'N'}).game;const m=g.map!;const a=m.cells.findIndex(c=>c?.kind==='PORTAL');m.pos={x:(a%m.w===0?1:a%m.w-1),y:Math.floor(a/m.w)};g=dispatch(g,{kind:'move',dir:a%m.w===0?'W':'E'}).game;expect(g.portals).toContain('START_FIELD:0');expect(g.region).toBe('START_FIELD');g=dispatch(g,{kind:'return',destination:'START_TOWN:0'}).game;expect(g.map).toBeNull();expect(g.stack.return).toBe(2);expect(g.portals).toContain('START_FIELD:0')})
 it('RULE-29: 잘못된 복원 거부, 정상 맵 복원 유지',()=>{const g=fresh();expect(validateGame(g)).toEqual(g);const bad=structuredClone(g);bad.equip.weapon='bad';expect(()=>validateGame(bad)).toThrow();enter(g,'START_FIELD',0,{kind:'exit',dir:'S'});expect(validateGame(JSON.parse(JSON.stringify(g)))).toEqual(g)})
 it('난수 시드 재현 및 균등 범위',()=>{const a={rng:123},b={rng:123};for(let i=0;i<200;i++){const x=integer(a,20);expect(x).toBe(integer(b,20));expect(x).toBeGreaterThanOrEqual(1);expect(x).toBeLessThanOrEqual(20)}})
 it('모든 콘텐츠 참조 검사',()=>{for(const r of Object.values(regions)){for(const list of r.spawns){expect(list.length).toBeGreaterThan(0);list.forEach(x=>expect(monsters[x]).toBeTruthy())}Object.values(r.bosses).forEach(x=>expect(monsters[x]).toBeTruthy());Object.values(r.shops).flat().forEach(x=>expect(items[x]).toBeTruthy())}})
})
describe('추가 전투 및 저장 경계',()=>{
 it('실패 입력은 이전 상태 수정 안 함',()=>{const g=fresh(),before=JSON.stringify(g);expect(()=>dispatch(g,{kind:'buy',item:'red',count:1})).toThrow();expect(JSON.stringify(g)).toBe(before);expect(()=>dispatch(g,{kind:'step'})).toThrow()})
})

describe('교대 전투 및 골드 강화',()=>{
 it('초기 능력치 및 전 부위 자동 장착',()=>{const g=fresh(),s=playerStats(g);expect([g.hp,g.gold,s.str,s.dex,s.agi,s.con,s.atk,s.hit,s.dodge,s.def]).toEqual([10,0,1,1,1,10,2,1,1,0]);expect(Object.keys(g.equip)).toHaveLength(6);expect(requiredEXP(50)).toBe(35355)})
 it('몬스터 누적 분배 총합, 특화 비율과 성장',()=>{for(const type of ['attack','accuracy','evasion','health','balanced'] as const){for(let lv=1;lv<100;lv++)expect(Object.values(monsterAllocation(lv,type)).reduce((a,b)=>a+b,0)).toBe(lv-1)}expect(monsterAllocation(101,'attack')).toEqual({str:40,dex:20,agi:20,con:20})})
 it('D안 명중과 최소 피해',()=>{expect(hitChance(1,1)).toBe(60);expect(hitChance(1,1000)).toBe(5);expect(hitChance(1000,1)).toBe(95);const s=playerStats(fresh());let crit=false,miss=false;for(let seed=1;seed<1000;seed++){const a=resolveAttack({rng:seed},s,{...s,def:100});expect(a.damage).toBe(a.hit?1:0);if(a.critical)crit=true;if(!a.hit)miss=true}expect(crit&&miss).toBe(true)})
 it('양측 선공 가능, 동률 재판정 및 적 행동 후 교대',()=>{const g=battle(fresh(),true);expect(g.battle!.initiative!.player).not.toBe(g.battle!.initiative!.monster);g.battle!.initiative={player:1,monster:20};g.battle!.turn='monster';expect(isPlayerTurn(g)).toBe(false);expect(()=>dispatch(g,{kind:'attack',count:1})).toThrow();const r=dispatch(g,{kind:'step'});expect(r.logs.some(l=>l.combat?.actor==='monster')).toBe(true);expect(isPlayerTurn(r.game)).toBe(true);const q=dispatch(r.game,{kind:'attack',count:1}).game;expect(isPlayerTurn(q)).toBe(false);expect(dispatch(q,{kind:'step'}).game.battle?.turn).toBe('monster')})
 it('골드 강화 동일 확률 및 경계, 100G 차감',()=>{for(let k=0;k<40;k++)expect(enhancementChance(k)).toBe(Math.max(10,100-10*Math.floor(k/3)));let g=fresh();g.gold=200;for(const id of [g.equip.weapon!,g.equip.body!])g=dispatch(g,{kind:'enhance',id}).game;expect(g.gold).toBe(0);expect(playerStats(g).atk).toBe(3);expect(playerStats(g).def).toBe(1);expect(()=>dispatch(g,{kind:'enhance',id:g.equip.weapon!})).toThrow('골드 부족')})
 it('실패 시 비용만 차감',()=>{let failed=false;for(let seed=1;seed<100&&!failed;seed++){let g=fresh();g.gold=100;g.rng=seed;g.gear[0].enh=30;const r=dispatch(g,{kind:'enhance',id:g.gear[0].id}).game;if(r.gear[0].enh===30){failed=true;expect(r.gold).toBe(0)}}expect(failed).toBe(true)})
 it('드롭 옵션 및 물약 11~30%, 1 HP 최소',()=>{const g=fresh();addItem(g,'sword',1,'drop',10);expect(g.gear.at(-1)!.hit).toBeLessThan(10);addItem(g,'cloth',1,'drop',10);expect(g.gear.at(-1)!.hp).toBeLessThan(10);g.lv=91;g.points=90;g.hp=1;const r=dispatch(g,{kind:'potion',item:'red'}).game;expect(r.hp-1).toBeGreaterThanOrEqual(11);expect(r.hp-1).toBeLessThanOrEqual(30);expect(r.stack.red).toBe(9)})
 it('자유 분배 및 재개 가능한 전투 저장',()=>{let g=fresh();g.lv=2;g.points=1;g=dispatch(g,{kind:'allocate',attribute:'dex'}).game;expect(playerStats(g).dex).toBe(3);expect(g.points).toBe(0);g=battle(g);g.battle!.turn='player';g=dispatch(g,{kind:'attack',count:1}).game;expect(dispatch(validateGame(JSON.parse(JSON.stringify(g))),{kind:'step'})).toEqual(dispatch(g,{kind:'step'}))})
 it('승리 보상은 한 번, 레벨업 포인트 부여',()=>{const g=battle(fresh());g.battle!.turn='player';const c=g.map!.cells[g.battle!.target];if(c?.kind!=='MONSTER')throw Error('fixture');c.mob.hp=1;g.exp=requiredEXP(1)-10;for(let seed=1;seed<100;seed++){if(resolveAttack({rng:seed},playerStats(g),monsterStats(c.mob)).hit){g.rng=seed;break}}const r=dispatch(dispatch(g,{kind:'attack',count:1}).game,{kind:'step'}).game;expect(r.lv).toBe(2);expect(r.points).toBe(1);expect(r.battleReport?.outcome).toBe('victory');expect(r.hp).toBe(playerStats(r).maxHP);expect(()=>dispatch(r,{kind:'move',dir:'N'})).toThrow();expect(dispatch(r,{kind:'ackBattleReport'}).game.battleReport).toBeUndefined()})
})


describe('전투 중 보조 물약 행동',()=>{
 it('턴당 한 번 즉시 회복하고 공격 가능, 다음 내 차례 초기화',()=>{
  const g=battle(fresh(),true);g.hp=1;g.gear.find(e=>e.id===g.equip.body)!.enh=100;g.battle!.initiative={player:20,monster:1};g.battle!.turn='player';
  const round=g.battle!.round,target=g.battle!.target,enemy=structuredClone(g.map!.cells[target]);
  const first=dispatch(g,{kind:'potion',item:'red'}).game;
  expect(first.hp).toBeGreaterThan(g.hp);expect(first.stack.red).toBe(9);expect(first.battle!.round).toBe(round);expect(first.battle!.potionUsed).toBe(true);expect(isPlayerTurn(first)).toBe(true);expect(first.map!.cells[target]).toEqual(enemy);
  const restored=validateGame(first);expect(()=>dispatch(restored,{kind:'potion',item:'red'})).toThrow('이미 사용했습니다');expect(restored.stack.red).toBe(9);
  const attack=dispatch(restored,{kind:'attack',count:1}).game;expect(attack.battle!.command?.kind).toBe('attack');
  const enemyTurn=dispatch(attack,{kind:'step'}).game;expect(enemyTurn.battle!.turn).toBe('monster');expect(enemyTurn.battle!.round).toBe(round);
  const next=dispatch(enemyTurn,{kind:'step'}).game;expect(next.battle!.turn).toBe('player');expect(next.battle!.round).toBe(round+1);expect(next.battle!.potionUsed).toBe(false);
  const second=dispatch(next,{kind:'potion',item:'red'}).game;expect(second.stack.red).toBe(8);expect(second.battle!.stats!.potions).toBe(2)
 })
 it('몬스터 턴과 공격 대기 중 물약 사용 불가, 이전 상태 유지',()=>{
  const g=battle(fresh(),true);g.hp=1;g.battle!.turn='monster';
  const before=structuredClone(g);expect(()=>dispatch(g,{kind:'potion',item:'red'})).toThrow('플레이어 행동 차례');expect(g).toEqual(before);
  g.battle!.turn='player';const queued=dispatch(g,{kind:'attack',count:1}).game;
  expect(()=>dispatch(queued,{kind:'potion',item:'red'})).toThrow('플레이어 행동 차례')
 })
 it('이전 예약 물약을 처리해도 턴 유지 및 사용 제한 기록',()=>{
  const g=battle(fresh());g.hp=1;g.battle!.turn='player';g.battle!.command={kind:'potion',item:'red'};
  const next=dispatch(validateGame(g),{kind:'step'}).game;
  expect(next.stack.red).toBe(9);expect(next.hp).toBeGreaterThan(1);expect(isPlayerTurn(next)).toBe(true);expect(next.battle!.potionUsed).toBe(true)
 })
})
describe('선제 공격·라운드 및 파생 능력치',()=>{
 it('비선공 3종은 플레이어 첫 공격 후에만 양측 D20 판정',()=>{
  expect(Object.values(monsters).filter(d=>!d.aggressive).map(d=>d.id).sort()).toEqual(['hare','moth','rat'])
  const g=battle(fresh());expect(g.battle!.initiative).toBeNull();expect(g.battle!.turn).toBe('player');
  const queued=dispatch(validateGame(g),{kind:'attack',count:1}).game;
  const r=dispatch(queued,{kind:'step'});expect(r.game.battle!.initiative).not.toBeNull();const x=r.game.battle!.initiative!;
  expect(x.player).not.toBe(x.monster);expect(r.game.battle!.turn).toBe(x.player>x.monster?'player':'monster');expect(r.game.battle!.round).toBe(1);expect(r.game.battle!.stats!.attacks).toBe(1)
 })
 it('몬스터 선공도 양측 행동 후 라운드 증가',()=>{
  const g=battle(fresh(),true);g.battle!.initiative={player:1,monster:20};g.battle!.turn='monster';g.gear.find(e=>e.id===g.equip.body)!.enh=100;
  const p=dispatch(g,{kind:'step'}).game;expect(p.battle!.turn).toBe('player');expect(p.battle!.round).toBe(1);
  const m=dispatch(dispatch(p,{kind:'attack',count:1}).game,{kind:'step'}).game;expect(m.battle!.turn).toBe('monster');expect(m.battle!.round).toBe(2)
 })
 it('몬스터는 STR만 ATK에 적용, 기본 DEF 0; 물약 공통 드롭 단일 판정',()=>{
  const s=monsterStats({id:'mob',def:'hare',lv:1,grade:'NORMAL',unique:false,hp:10});expect([s.atk,s.str,s.def]).toEqual([1,1,0]);expect(commonLoot.filter(l=>l.item==='red')).toEqual([{item:'red',rate:2000,qty:[1,5]}])
 })
 it('이전 v2 진행 중 전투는 주사위와 차례 유지, 사용한 물약 복구',()=>{
  const g=battle(fresh(),true);g.battle!.initiative={player:1,monster:20};g.battle!.round=2;g.battle!.turn='player';g.battle!.stats!.last={actor:'player',kind:'heal',amount:1};
  const legacy=JSON.parse(JSON.stringify(g));delete legacy.battle.potionUsed;const migrated=validateGame(legacy);
  expect(migrated.battle!.initiative).toEqual(g.battle!.initiative);expect(migrated.battle!.round).toBe(1);expect(migrated.battle!.turn).toBe('player');expect(migrated.battle!.potionUsed).toBe(true)
 })
})

describe('지역·유형·등급별 드롭 보완',()=>{
 it('새벽섬 균등 분포와 지역 특화, 유형별 추가 드롭 및 상자 6종 풀',()=>{
  const gear=['sword','cloth','legs','helmet','gloves','boots']
  expect(randomGearLoot.items).toEqual(gear)
  expect(randomGearLoot.items.every(id=>items[id].kind==='equipment')).toBe(true)
  expect(regions.START_FIELD.loot.map(x=>x.rate)).toEqual([58,58,58,58,58,58])
  const favored={START_DUNGEON:'cloth',WEST_FIELD:'sword',ORC_WOODS:'gloves',EAST_FIELD:'boots',WEST_DUNGEON:'helmet',DESERT:'legs',INSECT_DUNGEON:'gloves',WYRM_VALLEY:'sword',WYRM_DUNGEON:'cloth'}
  for(const [region,id] of Object.entries(favored)){
   const loot=regions[region].loot;expect(loot.map(x=>x.item)).toEqual(gear)
   expect(loot.map(x=>x.rate)).toEqual(gear.map(x=>x===id?150:40))
  }
  expect(Object.fromEntries(Object.entries(typeLoot).map(([k,v])=>[k,v.map(x=>[x.item,x.rate,x.qty])]))).toEqual({
   attack:[['sword',50,[1,1]]],accuracy:[['gloves',25,[1,1]],['helmet',25,[1,1]]],
   evasion:[['boots',50,[1,1]]],health:[['cloth',25,[1,1]],['legs',25,[1,1]]],
   balanced:[['red',500,[1,2]]]
  })
  for(const r of Object.values(regions))expect(r.chestLoot.map(x=>[x.item,x.rate,x.qty])).toEqual([['red',6000,[1,5]],['return',3000,[1,2]]])
  expect(randomGearLoot.gradeRates).toEqual({NORMAL:0,ELITE:0,RARE:1000,BOSS:3000})
  expect([randomGearLoot.uniqueRate,randomGearLoot.chestRate]).toEqual([10000,1200])
 })
 it('확정 무작위 장비 1개, 강화 0 및 옵션 범위, 결과 집계; 0%는 판정 없음',()=>{
  const g=fresh(),logs:Log[]=[],obtained:Record<string,number>={},seed=g.rng
  applyRandomGear(g,logs,0,10,obtained);expect(g.rng).toBe(seed);expect(logs).toEqual([])
  applyRandomGear(g,logs,10000,10,obtained)
  expect(g.gear).toHaveLength(7);const e=g.gear.at(-1)!
  expect(randomGearLoot.items).toContain(e.item);expect(e.enh).toBe(0);expect(e.source).toBe('drop')
  expect(e.hit+e.hp).toBeLessThan(10);expect(e.hit+e.hp).toBeGreaterThanOrEqual(0)
  expect(obtained).toEqual({[e.item]:1});expect(logs[0].text).toBe('무작위 장비 드롭 100%: 성공')
 })
 it('처치 보상: 등급 배율 없는 별도 장비 판정, 고유 보스는 100% 한 번만, 결과창과 일치',()=>{
  for(const [grade,unique,rate] of [['NORMAL',false,0],['ELITE',false,0],['RARE',false,10],['BOSS',false,30],['BOSS',true,100]] as const){
   const g=battle(fresh());const c=g.map!.cells[g.battle!.target];if(c?.kind!=='MONSTER')throw Error('fixture')
   c.mob.def=unique?'boss_island':'goblin';c.mob.grade=grade;c.mob.unique=unique;c.mob.lv=monsters[c.mob.def].baseLevel+B.grades[grade].lv;c.mob.hp=1
   g.battle!.initiative={player:20,monster:1};g.battle!.turn='player';g.gear[0].hit=1000
   for(let seed=1;seed<100;seed++){if(resolveAttack({rng:seed},playerStats(g),monsterStats(c.mob)).hit){g.rng=seed;break}}
   const r=dispatch(dispatch(g,{kind:'attack',count:1}).game,{kind:'step'})
   expect(r.game.battle).toBeNull();expect(r.game.battleReport?.outcome).toBe('victory')
   const checks=r.logs.filter(x=>x.text.startsWith('무작위 장비 드롭'))
   expect(checks).toHaveLength(rate===0?0:1)
   if(rate)expect(checks[0].text).toContain(`무작위 장비 드롭 ${rate}%:`)
   if(unique){expect(checks[0].text).toBe('무작위 장비 드롭 100%: 성공');expect(r.game.gear.length).toBeGreaterThanOrEqual(7)}
   const gains:Record<string,number>={}
   for(const e of r.game.gear.slice(6)){gains[e.item]=(gains[e.item]??0)+1;expect(e.hit+e.hp).toBeLessThan(c.mob.lv)}
   expect(Object.fromEntries(Object.entries(r.game.battleReport!.loot).filter(([id])=>items[id].kind==='equipment'))).toEqual(gains)
   expect(r.logs.some(x=>x.text.startsWith(`${unique?'신발':'상의'} 드롭 ${(unique?0.5:0.25)*B.grades[grade].drop}%:`))).toBe(true)
  }
 })
 it('상자는 골드와 소비품 판정 유지, 장비는 독립적인 12% 1회 및 지역 옵션',()=>{
  const base=fresh();enter(base,'START_DUNGEON',1);const m=base.map!;m.pos={x:10,y:10}
  const target=idx(m,{x:11,y:10});m.cells[target]={kind:'CHEST'}
  let found=false
  for(let seed=1;seed<=100;seed++){
   const g=structuredClone(base);g.rng=seed;const r=dispatch(g,{kind:'move',dir:'E'})
   expect(r.game.map!.cells[target]).toBeNull();expect(r.game.gold).toBeGreaterThanOrEqual(40);expect(r.game.gold).toBeLessThanOrEqual(400)
   const checks=r.logs.filter(x=>x.text.startsWith('무작위 장비 드롭'))
   expect(checks).toHaveLength(1);expect(checks[0].text).toContain('무작위 장비 드롭 12%:')
   expect(r.logs.some(x=>x.text.startsWith('검 드롭'))).toBe(false)
   const drops=r.game.gear.slice(6);expect(drops.length).toBeLessThanOrEqual(1)
   if(drops.length){found=true;expect(drops[0].hit+drops[0].hp).toBeLessThan(4)}
  }
  expect(found).toBe(true)
 })
})


describe('마을 판매 및 가격',()=>{
 it('공통 가격 함수, 장비 복수 판매와 소비품 수량 판매, 로그와 잔액 일치',()=>{
  let g=fresh();expect(['sword','cloth','legs','helmet','gloves','boots','red','return'].map(sellPrice)).toEqual([500,500,250,250,250,250,25,50])
  addItem(g,'sword',1,'drop',10);addItem(g,'helmet',1,'drop',10)
  const [weapon,helmet]=g.gear.slice(-2);weapon.enh=5
  const result=dispatch(g,{kind:'sellGear',ids:[weapon.id,helmet.id]});g=result.game
  expect(g.gold).toBe(750);expect(g.gear).toHaveLength(6);expect(result.logs.map(x=>x.text)).toEqual(['검 판매 · 골드 +500','투구 판매 · 골드 +250'])
  const r=dispatch(g,{kind:'sellStack',item:'red',count:3});expect(r.game.gold).toBe(825);expect(r.game.stack.red).toBe(7);expect(r.logs[0].text).toBe('HP 회복 물약 ×3 판매 · 골드 +75')
 })
 it('착용·잠금·중복·수량 오류 및 마을 밖 판매 차단, 실패한 원본 보존',()=>{
  const g=fresh();addItem(g,'sword',2,'drop',1);const [extra,locked]=g.gear.slice(-2);locked.locked=true
  const before=structuredClone(g)
  expect(()=>dispatch(g,{kind:'sellGear',ids:[extra.id,g.equip.weapon!]})).toThrow()
  expect(()=>dispatch(g,{kind:'sellGear',ids:[locked.id]})).toThrow()
  expect(()=>dispatch(g,{kind:'sellGear',ids:[extra.id,extra.id]})).toThrow()
  expect(()=>dispatch(g,{kind:'sellStack',item:'red',count:11})).toThrow()
  expect(g).toEqual(before)
  enter(g,'START_FIELD',0);const field=structuredClone(g)
  expect(()=>dispatch(g,{kind:'sellGear',ids:[extra.id]})).toThrow('마을에서만')
  expect(()=>dispatch(g,{kind:'sellStack',item:'red',count:1})).toThrow('마을에서만')
  expect(g).toEqual(field)
 })
})

describe('마을 전용 강화',()=>{
 it('마을은 강화 가능, 필드/던전은 골드·장비·난수 변화 없이 차단',()=>{
  const g=fresh();g.gold=1000
  expect(dispatch(g,{kind:'enhance',id:g.equip.weapon!}).game.gold).toBe(900)
  for(const [region,floor] of [['START_FIELD',0],['START_DUNGEON',1]] as const){
   const outside=structuredClone(g);enter(outside,region,floor);const before=structuredClone(outside)
   expect(()=>dispatch(outside,{kind:'enhance',id:outside.equip.weapon!})).toThrow('강화는 마을에서만')
   expect(outside).toEqual(before)
  }
 })
})
