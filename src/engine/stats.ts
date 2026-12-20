import {B,items,monsters} from '../data/catalog'
import type{Game,Mob,Stats,Gear,Attributes,Attribute}from './types'
export const attributes:Attribute[]=['str','dex','agi','con']
export function integerSafe(n:number){if(!Number.isSafeInteger(n))throw Error('지원하는 정수 범위를 초과했습니다');return n}
export function requiredEXP(lv:number){const l=BigInt(lv);let n=10000n*l*l*l;if(n<2n)return Number(n);let x=n,y=(x+1n)/2n;while(y<x){x=y;y=(x+n/x)/2n};return integerSafe(Number(x))}
export const gradeFrom=(roll:number,floor:number)=>{const [a,b,c]=B.gradeBounds[floor];return roll<=a?'NORMAL':roll<=b?'ELITE':roll<=c?'RARE':'BOSS'}
export const hitChance=(hit:number,dodge:number)=>Math.max(B.hitMin,Math.min(B.hitMax,Math.round(100*B.hitMultiplier*hit/(B.hitMultiplier*hit+dodge))))
export const enhancementChance=(current:number)=>Math.max(B.enhancementMin,100-B.enhancementDecrease*Math.floor(current/B.enhancementBand))
export const sellPrice=(item:string)=>integerSafe(Math.floor(items[item].price*B.sellRate))
export const armorDEF=(g:Gear)=>integerSafe((items[g.item].def??0)+g.enh)
export const weaponATK=(g:Gear)=>integerSafe((items[g.item].atk??0)+g.enh)
export function baseStats(lv:number,allocation:Attributes):Attributes{
 return Object.fromEntries(attributes.map(k=>[k,integerSafe(B.baseAttributes[k]+lv-1+allocation[k])])) as Attributes
}
export function derive(lv:number,a:Attributes,atk=0,def=0,hit=0,hp=0):Stats{
 return {...a,lv,maxHP:integerSafe(a.con+hp),atk:integerSafe(a.str+atk),hit:integerSafe(a.dex+hit),dodge:a.agi,def}
}
export function playerStats(g:Game):Stats{
 let atk=0,def=0,hit=0,hp=0
 for(const id of Object.values(g.equip)){const e=g.gear.find(x=>x.id===id);if(!e)throw Error('장비 참조 누락');if(items[e.item].slot==='weapon'){atk+=weaponATK(e);hit+=e.hit}else{def+=armorDEF(e);hp+=e.hp}}
 return derive(g.lv,baseStats(g.lv,g.allocation),atk,integerSafe(def),hit,hp)
}
// Allocate exact cumulative extra points by largest remainder; fixed attribute order breaks ties.
export function monsterAllocation(lv:number,type:keyof typeof B.mobWeights):Attributes{
 const n=lv-1,weights=B.mobWeights[type],raw=weights.map(w=>BigInt(n)*BigInt(w)),a=raw.map(x=>Number(x/100n)),left=n-a.reduce((x,y)=>x+y,0)
 const order=attributes.map((_,i)=>i).sort((i,j)=>Number(raw[j]%100n-raw[i]%100n)||i-j)
 for(let i=0;i<left;i++)a[order[i]]++
 return Object.fromEntries(attributes.map((k,i)=>[k,a[i]])) as Attributes
}
export function monsterStats(m:Mob):Stats{return derive(m.lv,baseStats(m.lv,monsterAllocation(m.lv,monsters[m.def].type)))}
