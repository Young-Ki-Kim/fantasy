import type {Dice} from './types'
export type RandomState={rng:number}
export function next(r:RandomState):number{
 let x=r.rng>>>0; if(!x)x=0x9e3779b9
 x^=x<<13;x^=x>>>17;x^=x<<5
 r.rng=x>>>0
 return r.rng
}
export function integer(r:RandomState,n:number):number{
 if(!Number.isSafeInteger(n)||n<1||n>0xffffffff)throw Error('주사위 범위 오류')
 const range=0xffffffff, limit=range-range%n
 let v:number; do{v=next(r)-1}while(v>=limit)
 return v%n+1
}
export function rolls(r:RandomState,d:Dice|number[]):number[]{
 const [n,s]=d;if(!Number.isInteger(n)||n<1||n>10000)throw Error('주사위 개수 오류')
 return Array.from({length:n},()=>integer(r,s))
}
export const total=(x:number[])=>x.reduce((a,b)=>a+b,0)
export const roll=(r:RandomState,d:Dice|number[])=>total(rolls(r,d))
export function chance(r:RandomState,basisPoints:number){return integer(r,10000)<=Math.min(10000,Math.max(0,basisPoints))}
export function pick<T>(r:RandomState,arr:T[]):T{if(!arr.length)throw Error('비어 있는 등장 목록');return arr[integer(r,arr.length)-1]}
