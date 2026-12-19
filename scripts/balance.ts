import {resolveAttack} from '../src/engine/game'
import {baseStats,derive,monsterAllocation,requiredEXP} from '../src/engine/stats'
import {integer} from '../src/engine/dice'
import {writeFileSync} from 'node:fs'
import type {Stats,MobType} from '../src/engine/types'
const trials=1500,rows:string[]=[]
function duel(left:Stats,right:Stats,seed:number){
 const rng={rng:seed};let a:number,b:number;do{a=integer(rng,20);b=integer(rng,20)}while(a===b)
 let player=a>b,p=left.maxHP,m=right.maxHP,turns=0
 while(p>0&&m>0&&turns<20000){if(player)m=Math.max(0,m-resolveAttack(rng,left,right).damage);else p=Math.max(0,p-resolveAttack(rng,right,left).damage);player=!player;turns++}
 return {win:m===0?1:0,turns,timeout:turns===20000?1:0}
}
for(const lv of [1,10,25,50,100,200])for(const type of ['attack','accuracy','evasion','health','balanced'] as MobType[]){
 const player=derive(lv,baseStats(lv,monsterAllocation(lv,'balanced')),1),mob=derive(lv,baseStats(lv,monsterAllocation(lv,type)))
 let wins=0,turns=0,timeout=0
 for(let i=0;i<trials;i++){const r=duel(player,mob,123456789+i*104729);wins+=r.win;turns+=r.turns;timeout+=r.timeout}
 rows.push(`| ${lv} | ${type} | ${(100*wins/trials).toFixed(2)}% | ${(turns/trials).toFixed(2)} | ${timeout} |`)
}
const txt='# BALANCE — 교대 전투 시뮬레이션\n\n동일 레벨, 플레이어 기본 무기(ATK 1), 몬스터 ATK=STR, 강화/물약 없음, 균형 분배 플레이어 대 몬스터.\n\n| LV | 몬스터 유형 | 승률 | 평균 행동 | 시간 초과 |\n|---:|---|---:|---:|---:|\n'+rows.join('\n')+'\n\n경험치: '+[1,10,20,50,100,200].map(lv=>`LV${lv} ${requiredEXP(lv)}`).join(', ')+'\n'
writeFileSync('docs/BALANCE.md',txt);console.log(txt)
