import {B,items,monsters} from '../data/catalog'
import type{Game,Mob,Stats,Gear}from './types'
export function integerSafe(n:number){if(!Number.isSafeInteger(n))throw Error('지원하는 정수 범위를 초과했습니다');return n}
export function maxHP(lv:number,con:number){return integerSafe(Number(BigInt(B.baseHP)+BigInt(lv)*BigInt(con)))}
export function requiredEXP(lv:number){const l=BigInt(lv);let n=10000n*l*l*l;if(n<2n)return Number(n);let x=n,y=(x+1n)/2n;while(y<x){x=y;y=(x+n/x)/2n};return integerSafe(Number(x))}
export const hitBonus=(a:number,b:number)=>Math.trunc((a-b)/B.levelHitStep)
export const hitChance=(a:number,b:number,ac:number)=>Math.max(1,Math.min(19,21+hitBonus(a,b)-ac))*5
export const levelDamage=(lv:number)=>Math.floor(lv/B.levelDamageStep)
export function gradeFrom(roll:number,floor:number){const [a,b,c]=B.gradeBounds[floor];return roll<=a?'NORMAL':roll<=b?'ELITE':roll<=c?'RARE':'BOSS'}
export function armorDR(g:Gear){const d=items[g.item];return integerSafe((d.dr??0)+Number(BigInt(g.enh)*BigInt(d.drQuarter??4)/4n))}
export function playerStats(g:Game):Stats{
 let s:Stats={lv:g.lv,maxHP:maxHP(g.lv,B.baseCON),str:B.baseSTR,con:B.baseCON,ap:B.baseAP,ac:B.baseAC,dr:0,dice:[1,2],enh:0}
 for(const id of Object.values(g.equip)){const a=g.gear.find(x=>x.id===id);if(!a)throw Error('장비 참조 누락');const d=items[a.item];s.ap+=d.ap??0;s.ac+=d.ac??0
 if(d.slot==='weapon'){s.dice=d.dice!;s.str+=a.str;s.ap+=a.ap;s.enh=a.enh}else{s.dr=integerSafe(s.dr+armorDR(a))}
 }
 return s
}
export function monsterStats(m:Mob):Stats{const d=monsters[m.def];return {lv:m.lv,maxHP:maxHP(m.lv,d.con),str:d.str,con:d.con,ap:d.ap,ac:d.ac,dr:d.dr,dice:d.dice,enh:0}}
export const enhancementChance=(current:number,weapon:boolean)=>Math.max(B.enhancementMin,100-B.enhancementDecrease*Math.max(0,current+1-(weapon?B.safeWeapon:B.safeArmor)))
