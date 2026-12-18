import {newGame,resolveAttack} from '../src/engine/game'
import {playerStats,maxHP,requiredEXP} from '../src/engine/stats'
import {B,items,regions} from '../src/data/catalog'
import {roll,integer} from '../src/engine/dice'
import {writeFileSync} from 'node:fs'
import type {Stats} from '../src/engine/types'
const trials=1500
function duel(left:Stats,right:Stats,seed:number){
 const r={rng:seed}, threshold=40+roll(r,[3,20]);let p=left.maxHP,m=right.maxHP,a=0,b=0,tick=0,att=0,ma=0
 while(p>0&&m>0&&tick<20000){tick++;a+=Math.max(1,roll(r,[1,20])+left.ap);b+=Math.max(1,roll(r,[1,20])+right.ap)
 const ready:string[]=[];if(a>=threshold)ready.push('p');if(b>=threshold)ready.push('m');if(ready.length===2&&(b>a||b===a&&integer(r,2)===2))ready.reverse()
 for(const who of ready){if(!p||!m)break;if(who==='p'){a=0;att++;m=Math.max(0,m-resolveAttack(r,left,right).damage)}else{b=0;ma++;p=Math.max(0,p-resolveAttack(r,right,left).damage)}}
 }
 return {win:m===0?1:0,tick,att,ma,timeout:tick===20000?1:0}
}
const fmt=(x:number)=>x.toFixed(2)
const rows:string[]=[]
for(const lv of [1,10,25,50,100,200]){
 for(const id of ['dagger','sword','greatsword']){
  const d=items[id];const s:Stats={lv,maxHP:maxHP(lv,3),str:10,con:3,ap:(d.ap??0)+4,ac:11,dr:0,dice:d.dice!,enh:0}
  const enemy:Stats={lv,maxHP:maxHP(lv,3),str:10,con:3,ap:0,ac:8,dr:0,dice:[1,8],enh:0}
  const agg={win:0,tick:0,att:0,ma:0,timeout:0}
  for(let i=0;i<trials;i++){const r=duel(s,enemy,123456789+i*104729);for(const k of Object.keys(agg) as (keyof typeof agg)[])agg[k]+=r[k]}
  rows.push(`| ${lv} | ${d.name} | ${fmt(agg.win*100/trials)}% | ${fmt(agg.tick/trials)} | ${fmt(agg.att/trials)} | ${agg.timeout} |`)
 }
}
const txt=`# BALANCE — 초기 정량 검증 결과

기준: GDD 1.0.0, src/data/balance.json, 코드 0.1.0. 아래 결과는 실행한 단순 1:1 전투 모델의 실제 시뮬레이션이다. 각 조합 ${trials}회, 동일 레벨 상대, 적 AC8·DR0·STR10·CON3·1D8·AP0, 플레이어 천갑, 무기 강화/추가옵션/방패/물약 없음. AP 기준 40+3D20, 초과 소멸, 동점 무작위, 일반 명중/치명타/DR 계산은 게임 공식을 사용했다. 선공 AP 경쟁만 적용.

| LV | 무기 | 승률 | 평균 Tick | 평균 플레이어 공격 시도 | 시간 초과 |
|---:|---|---:|---:|---:|---:|
${rows.join('\n')}

## 해석

- 고레벨 전투의 승률과 행동 수는 장비 강화/적 고유 스탯에 크게 좌우된다. 이 표는 사냥 성공 가능성 비교이며 실제 지역/장비 파밍을 반영하지 않는다.
- 초반 생존성, 60% 맵 밀도, 보물상자 재입장 루프, DR 다부위 강화, 고등급 보상 경제는 추가 플레이 테스트 대상이다.
- 목표 LV50까지 실제 30시간은 아직 검증되지 않았다. 위 Tick은 실제 시간 단위가 아니다.
- 밸런스 수치는 사용자 확정 규칙이므로 코드/설정에 그대로 유지했다. 조정안은 별도 승인 후 적용한다.

## 경험치 참고
`+ [1,10,20,50,100,200].map(lv=>`- LV${lv}: ${requiredEXP(lv).toLocaleString()} EXP`).join('\n')+'\n'
writeFileSync('docs/BALANCE.md',txt);console.log(txt)
