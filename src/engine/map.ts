import {B,regions,monsters} from '../data/catalog'
import {integer,pick,roll} from './dice'
import {gradeFrom,monsterStats} from './stats'
import type {Game,Dir,Pos,Cell,MapState,Mob} from './types'
export const DELTA:Record<Dir,[number,number]>={N:[0,-1],NE:[1,-1],E:[1,0],SE:[1,1],S:[0,1],SW:[-1,1],W:[-1,0],NW:[-1,-1]}
export const DIRS=Object.keys(DELTA) as Dir[]
export const opposite=(d:Dir)=>DIRS[(DIRS.indexOf(d)+4)%8]
export const idx=(m:MapState,p:Pos)=>p.y*m.w+p.x
export const inBounds=(m:MapState,p:Pos)=>p.x>=0&&p.y>=0&&p.x<m.w&&p.y<m.h
export const portalKey=(region:string,floor:number)=>region+':'+floor
export const VIEW_RADIUS=2
export function reveal(m:MapState){const i=idx(m,m.pos);m.visited??=[];if(!m.visited.includes(i))m.visited.push(i);for(let dy=-VIEW_RADIUS;dy<=VIEW_RADIUS;dy++)for(let dx=-VIEW_RADIUS;dx<=VIEW_RADIUS;dx++){const p={x:m.pos.x+dx,y:m.pos.y+dy};if(inBounds(m,p)){const i=idx(m,p);m.seen[i]=structuredClone(m.cells[i])}}}
export type Entry={kind:'exit',dir:Dir}|{kind:'stairs',from:number}|{kind:'portal'}
export function makeMob(g:Game):Mob{
 const r=regions[g.region];const list=r.spawns[g.floor?g.floor-1:0];let def=pick(g,list)
 const grade=gradeFrom(roll(g,[2,10]),g.floor);let unique=false
 const boss=r.bosses[String(g.floor)];if(grade==='BOSS'&&boss&&integer(g,B.uniqueBossSides)===B.uniqueBossSides){def=boss;unique=true}
 const lv=monsters[def].baseLevel+r.bonus+B.grades[grade].lv
 const m:Mob={id:'m'+ ++g.serial,def,lv,grade,unique,hp:1};m.hp=monsterStats(m).maxHP;return m
}
export function enter(g:Game,region:string,floor:number,entry?:Entry){
 const r=regions[region];if(!r)throw Error('지역 오류')
 if(r.kind==='dungeon'&&(floor<1||floor>r.spawns.length)||r.kind!=='dungeon'&&floor!==0)throw Error('층 오류')
 g.region=region;g.floor=floor;g.battle=null
 if(r.kind==='town'){g.map=null;return}
 const w=r.kind==='field'?B.fieldSize:B.dungeonSize
 const m:MapState={id:++g.serial,w,h:w,cells:Array(w*w).fill(null),seen:{},visited:[],pos:{x:0,y:0}}
 const reserve=(c:Cell,allowed?:number[])=>{const pool=(allowed??m.cells.map((_,i)=>i)).filter(i=>!m.cells[i]);const i=pick(g,pool);m.cells[i]=c;return i}
 if(floor<=1)for(const d of DIRS){const to=r.exits[d];if(!to)continue;const [dx,dy]=DELTA[d];const allowed=m.cells.map((_,i)=>i).filter(i=>{const x=i%w,y=Math.floor(i/w);return dx&&dy?x===(dx===1?w-1:0)&&y===(dy===1?w-1:0):dx?x===(dx===1?w-1:0)&&y>0&&y<w-1:y===(dy===1?w-1:0)&&x>0&&x<w-1});reserve({kind:'EXIT',dir:d,to},allowed)}
 if(r.kind==='dungeon'){if(floor>1)reserve({kind:'STAIRS',to:floor-1});if(floor<r.spawns.length)reserve({kind:'STAIRS',to:floor+1})}
 const portal=reserve({kind:'PORTAL',key:portalKey(region,floor)})
 let start=entry?.kind==='exit'?m.cells.findIndex(c=>c?.kind==='EXIT'&&c.dir===entry.dir):entry?.kind==='stairs'?m.cells.findIndex(c=>c?.kind==='STAIRS'&&c.to===entry.from):entry?.kind==='portal'?portal:-1
 if(start<0){if(entry)throw Error('진입 표식 누락');start=pick(g,m.cells.map((_,i)=>i).filter(i=>!m.cells[i]))}
 m.pos={x:start%w,y:Math.floor(start/w)}
 for(let i=0;i<m.cells.length;i++)if(i!==start&&!m.cells[i]){const dice=r.kind==='field'?B.chestFieldDice:B.chestDungeonDice;if(roll(g,dice)===dice[0]*dice[1])m.cells[i]={kind:'CHEST'}}
 for(let i=0;i<m.cells.length;i++)if(i!==start&&!m.cells[i]&&roll(g,B.monsterSpawnDice)>B.monsterSpawnThreshold)m.cells[i]={kind:'MONSTER',mob:makeMob(g)}
 g.map=m;reveal(m)
}
