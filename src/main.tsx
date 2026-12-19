import React,{useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {useGame} from './storage/store'
import {download,saveSlot} from './storage/save'
import {B,items,monsters,regions} from './data/catalog'
import {compareGear,destinations,getMob,isPlayerTurn} from './engine/game'
import {armorDR,enhancementChance,levelDamage,monsterStats,playerStats,requiredEXP} from './engine/stats'
import {idx,inBounds,DELTA,DIRS,VIEW_RADIUS} from './engine/map'
import type{BattleReport,Cell,CombatFeedback,Dir,Game,Gear,Grade,Slot}from './engine/types'
import './style.css'
const directionName:Record<Dir,string>={N:'북',NE:'북동',E:'동',SE:'남동',S:'남',SW:'남서',W:'서',NW:'북서'}
const arrows:Record<Dir,string>={N:'↑',NE:'↗',E:'→',SE:'↘',S:'↓',SW:'↙',W:'←',NW:'↖'}
const slots:Slot[]=['weapon','body','legs','helmet','gloves','boots','shield']
const slotName={weapon:'무기',body:'상의',legs:'하의',helmet:'투구',gloves:'장갑',boots:'신발',shield:'방패'}
const grades:Record<Grade,string>={NORMAL:'일반',ELITE:'정예',RARE:'희귀',BOSS:'보스'}
const n=(x:number)=>x.toLocaleString('ko-KR')
function Sprite({id,fallback='◆',small=false}:{id:string,fallback?:string,small?:boolean}){const[fail,setFail]=useState(false);useEffect(()=>setFail(false),[id]);return fail?<span className="sprite-fallback">{fallback}</span>:<img className={'sprite'+(small?' small':'')} src={import.meta.env.BASE_URL+'assets/sprites/'+id+'.png'} alt="" onError={()=>setFail(true)}/>}
function cellInfo(c:Cell|null|undefined){if(!c)return {name:'빈 공간',icon:'·',sprite:'',grade:undefined,sub:''};switch(c.kind){case'MONSTER':return{name:monsters[c.mob.def].name,icon:'M',sprite:monsters[c.mob.def].sprite,grade:c.mob.grade,sub:'Lv. '+c.mob.lv};case'CHEST':return{name:'보물상자',icon:'C',sprite:'chest',sub:''};case'PORTAL':return{name:'포탈',icon:'T',sprite:'portal',sub:''};case'STAIRS':return{name:'계단',icon:'S',sprite:'stairs',sub:'B'+c.to+'F'};case'EXIT':return{name:regions[c.to].name,icon:'E',sprite:'exit',sub:arrows[c.dir]+' 출입구'};case'NPC':return{name:c.name,icon:'N',sprite:'npc',sub:''}}}
function Bar({label,value,max,color}:{label:string,value:number,max:number,color:string}){return <div className="bar-wrap"><div className="bar-label"><span>{label}</span><strong>{n(value)} / {n(max)}</strong></div><div className="bar-track"><div style={{width:Math.max(0,Math.min(100,value/max*100))+'%',background:color}}/></div></div>}
function Start(){const {slots,refresh,create,open,remove,import:restore,error}=useGame();const[name,setName]=useState('');const file=useRef<HTMLInputElement>(null);useEffect(()=>{void refresh()},[])
return <main className="start"><section className="start-card"><div className="rune">✦</div><div className="eyebrow">SINGLE PLAYER · FANTASY RPG</div><h1>새벽섬 연대기</h1><p>사냥하고, 탐험하고, 살아남아라.</p><div className="form"><input aria-label="캐릭터 이름" placeholder="캐릭터 이름" value={name} maxLength={30} onChange={e=>setName(e.target.value)}/><button className="primary" onClick={()=>void create(name)}>새 모험 시작</button></div><h2>저장된 모험</h2>{slots.length?slots.map(g=><div className="save-row" key={g.id}><button onClick={()=>open(g)}><strong>{g.name}</strong><span>Lv. {g.lv} · {regions[g.region]?.name}</span></button><button className="danger" onClick={()=>{if(confirm('이 캐릭터를 삭제할까요?'))void remove(g.id)}}>삭제</button></div>):<p className="muted">저장된 캐릭터 없음</p>}<button onClick={()=>file.current?.click()}>JSON 백업 복원</button><input type="file" hidden accept=".json,application/json" ref={file} onChange={async e=>{const f=e.target.files?.[0];if(f){try{await restore(JSON.parse(await f.text()))}catch{alert('JSON 파일을 읽을 수 없습니다')}}}}/>{error&&<p className="error">{error}</p>}<small>브라우저 로컬 저장 · 독립 캐릭터</small></section></main>}
function StatsPanel({g}:{g:Game}){const s=playerStats(g);return <section className="panel stats"><h2>캐릭터</h2><div className="avatar"><Sprite id="player"/><div><strong>{g.name}</strong><p>Lv. {g.lv}</p></div></div><dl>{Object.entries({STR:s.str,CON:s.con,AC:s.ac,DR:s.dr,'AP Bonus':s.ap,DMG:s.dice[0]+'D'+s.dice[1]+' + 1D'+s.str+' + '+(s.enh+levelDamage(g.lv))}).map(([key,value])=><React.Fragment key={key}><dt>{key}</dt><dd>{value}</dd></React.Fragment>)}</dl><h2>착용 장비</h2>{slots.map(slot=>{const e=g.gear.find(a=>a.id===g.equip[slot]);return <div className="equip-row" key={slot}><span>{slotName[slot]}</span><b>{e?'+'+e.enh+' '+items[e.item].name:'—'}</b></div>})}</section>}
function Grid({g,disabled}:{g:Game,disabled:boolean}){
 const m=g.map!,{act}=useGame(),size=VIEW_RADIUS*2+1
 return <div className="grid" aria-label="주변 5×5 시야 · 인접 8칸 이동, 외곽 관찰">{Array.from({length:size*size},(_,i)=>{
  const dx=i%size-VIEW_RADIUS,dy=Math.floor(i/size)-VIEW_RADIUS,p={x:m.pos.x+dx,y:m.pos.y+dy}
  if(dx===0&&dy===0)return <div className="tile player" key={i}><Sprite id="player"/><strong>{g.name}</strong><small>현재 위치</small></div>
  const d=DIRS.find(dir=>DELTA[dir][0]===dx&&DELTA[dir][1]===dy),valid=inBounds(m,p),inf=cellInfo(valid?m.cells[idx(m,p)]:undefined)
  const label=(valid?inf.name:'경계')+(valid&&inf.sub?' · '+inf.sub:'')+(inf.grade?' · '+grades[inf.grade]:'')
  const body=<>{valid?(inf.sprite?<Sprite id={inf.sprite} fallback={inf.icon}/>:<span className="empty-dot">·</span>):<span>—</span>}<strong>{valid?inf.name:'경계'}</strong>{valid&&inf.sub&&<small>{inf.sub}</small>}</>
  const cls='tile'+(inf.grade?' grade-'+inf.grade:'')+(!valid?' boundary':'')
  return d?<button className={cls+' adjacent'} disabled={!valid||disabled} key={i} onClick={()=>void act({kind:'move',dir:d})} title={directionName[d]+' · '+label} aria-label={directionName[d]+' · '+label}><span className="arrow" aria-hidden="true">{arrows[d]}</span>{body}</button>:<div className={cls+' observed'} key={i} title={'관찰 전용 · '+label} aria-label={'관찰 전용 · '+label}>{body}</div>
 })}</div>
}
const MAP_CELL=20,MAP_GAP=2,MAP_STEP=MAP_CELL+MAP_GAP,MAP_MAX_SCALE=2.4
const mapSymbols:Record<Cell['kind'],string>={MONSTER:'⚔︎',CHEST:'',EXIT:'↗',STAIRS:'≋',PORTAL:'◉',NPC:'◆'}
const mapCellLabel=(m:NonNullable<Game['map']>,i:number,visited:Set<number>)=>{
 const current=i===idx(m,m.pos),known=Object.hasOwn(m.seen,i),info=known?cellInfo(m.seen[i]):null
 return `(${i%m.w+1}, ${Math.floor(i/m.w)+1}) · ${current?'현재 위치':!known?'미탐험':visited.has(i)?'방문 완료':'발견 · 방문 기록 없음'}${info?' · '+info.name+(info.sub?' '+info.sub:'')+(info.grade?' · '+grades[info.grade]:''):''}`
}
const MapGrid=React.memo(function MapGrid({m,selected,onSelect}:{m:NonNullable<Game['map']>,selected:number,onSelect:(i:number)=>void}){
 const current=idx(m,m.pos),visited=new Set(m.visited??[current])
 const l=Math.max(0,m.pos.x-VIEW_RADIUS),t=Math.max(0,m.pos.y-VIEW_RADIUS)
 const r=Math.min(m.w-1,m.pos.x+VIEW_RADIUS),b=Math.min(m.h-1,m.pos.y+VIEW_RADIUS)
 return <div className="whole-map" style={{gridTemplateColumns:`repeat(${m.w}, ${MAP_CELL}px)`}}>
  {Array.from({length:m.w*m.h},(_,i)=>{
   const known=Object.hasOwn(m.seen,i),p=i===current,c=known?m.seen[i]:null,grade=c?.kind==='MONSTER'?c.mob.grade:undefined
   const cls='map-cell '+(p?'you':!known?'unknown':visited.has(i)?'visited':'discovered')+(!p&&c?' map-'+c.kind.toLowerCase():'')+(selected===i?' chosen':'')
   const label=mapCellLabel(m,i,visited)
   return <button key={i} type="button" data-cell={i} className={cls} title={label} aria-label={label} aria-pressed={selected===i} aria-current={p?'location':undefined} tabIndex={selected===i?0:-1} onClick={()=>onSelect(i)}>
    {p?<span aria-hidden="true">●</span>:c?.kind==='CHEST'?<Sprite id="chest" fallback="▣"/>:c?<span aria-hidden="true">{mapSymbols[c.kind]}</span>:null}
    {!p&&grade&&<i className={'map-grade grade-'+grade} aria-hidden="true"/>}
   </button>
  })}
  <div className="map-vision" aria-hidden="true" style={{left:l*MAP_STEP-1,top:t*MAP_STEP-1,width:(r-l+1)*MAP_STEP,height:(b-t+1)*MAP_STEP}}/>
 </div>
})
type MapPoint={x:number,y:number}
type MapCamera=MapPoint&{scale:number}
function MapView({g}:{g:Game}){
 const m=g.map!,current=idx(m,m.pos)
 const viewport=useRef<HTMLDivElement>(null),size=useRef({w:0,h:0})
 const camera=useRef<MapCamera>({x:0,y:0,scale:1.1}),[view,setView]=useState(camera.current)
 const [selected,setSelected]=useState(current)
 const points=useRef(new Map<number,MapPoint>()),origin=useRef<MapPoint|null>(null),moved=useRef(false)
 const mapW=m.w*MAP_STEP-MAP_GAP,mapH=m.h*MAP_STEP-MAP_GAP
 const fitScale=()=>Math.min(MAP_MAX_SCALE,Math.max(.05,Math.min((size.current.w-8)/mapW,(size.current.h-8)/mapH)))
 const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n))
 function update(next:MapCamera){
  const {w,h}=size.current,s=next.scale
  const bounded={scale:s,x:clamp(next.x,w/2-(mapW-MAP_CELL/2)*s,w/2-MAP_CELL/2*s),y:clamp(next.y,h/2-(mapH-MAP_CELL/2)*s,h/2-MAP_CELL/2*s)}
  camera.current=bounded;setView(bounded)
 }
 function centerOn(i:number,scale=camera.current.scale){
  update({scale,x:size.current.w/2-(i%m.w*MAP_STEP+MAP_CELL/2)*scale,y:size.current.h/2-(Math.floor(i/m.w)*MAP_STEP+MAP_CELL/2)*scale})
 }
 function fit(){
  const s=fitScale();update({scale:s,x:(size.current.w-mapW*s)/2,y:(size.current.h-mapH*s)/2})
 }
 function zoom(factor:number,at?:MapPoint,nextAt?:MapPoint){
  const c=camera.current,p=at??{x:size.current.w/2,y:size.current.h/2},q=nextAt??p
  const scale=clamp(c.scale*factor,fitScale(),MAP_MAX_SCALE),ratio=scale/c.scale
  update({scale,x:q.x-(p.x-c.x)*ratio,y:q.y-(p.y-c.y)*ratio})
 }
 React.useLayoutEffect(()=>{
  const el=viewport.current;if(!el)return
  let first=true
  const resize=()=>{
   const before=size.current,c=camera.current,w=el.clientWidth,h=el.clientHeight
   if(!w||!h)return
   size.current={w,h}
   if(first){first=false;centerOn(current,Math.max(1.1,fitScale()))}
   else{const scale=Math.max(c.scale,fitScale()),ratio=scale/c.scale;update({scale,x:w/2-(before.w/2-c.x)*ratio,y:h/2-(before.h/2-c.y)*ratio})}
  }
  resize()
  const observer=new ResizeObserver(resize);observer.observe(el)
  const wheel=(e:WheelEvent)=>{e.preventDefault();const r=el.getBoundingClientRect();zoom(Math.exp(-e.deltaY*.002),{x:e.clientX-r.left-el.clientLeft,y:e.clientY-r.top-el.clientTop})}
  el.addEventListener('wheel',wheel,{passive:false})
  return()=>{observer.disconnect();el.removeEventListener('wheel',wheel)}
 },[m.id,m.w,m.h,current])
 function point(e:React.PointerEvent<HTMLDivElement>){const r=e.currentTarget.getBoundingClientRect();return {x:e.clientX-r.left-e.currentTarget.clientLeft,y:e.clientY-r.top-e.currentTarget.clientTop}}
 function down(e:React.PointerEvent<HTMLDivElement>){
  if(e.button!==0||points.current.size>=2)return
  const p=point(e);if(!points.current.size){origin.current=p;moved.current=false}
  points.current.set(e.pointerId,p)
  if(points.current.size===2){moved.current=true;for(const id of points.current.keys())e.currentTarget.setPointerCapture(id)}
 }
 function move(e:React.PointerEvent<HTMLDivElement>){
  const prev=points.current.get(e.pointerId);if(!prev)return
  const p=point(e),other=[...points.current.entries()].find(([id])=>id!==e.pointerId)?.[1]
  if(other){
   const distance=(a:MapPoint,b:MapPoint)=>Math.hypot(a.x-b.x,a.y-b.y)
   const mid=(a:MapPoint,b:MapPoint)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2})
   zoom(distance(p,other)/Math.max(1,distance(prev,other)),mid(prev,other),mid(p,other))
  }else if(moved.current||origin.current&&Math.hypot(p.x-origin.current.x,p.y-origin.current.y)>5){
   const from=moved.current?prev:origin.current!
   moved.current=true;if(!e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.setPointerCapture(e.pointerId)
   update({...camera.current,x:camera.current.x+p.x-from.x,y:camera.current.y+p.y-from.y})
  }
  points.current.set(e.pointerId,p)
 }
 function end(e:React.PointerEvent<HTMLDivElement>){
  points.current.delete(e.pointerId)
  if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)
  origin.current=[...points.current.values()][0]??null
 }
 const seen=Object.keys(m.seen).length,visited=new Set(m.visited??[current])
 const title=mapCellLabel(m,selected,visited)
 return <div className="map-view">
  <div className="map-toolbar">
   <div className="map-counts"><span>발견 <b>{seen}/{m.w*m.h}</b></span><span>방문 <b>{visited.size}</b></span></div>
   <div className="map-controls">
    <button aria-label="지도 축소" disabled={view.scale<=fitScale()+.001} onClick={()=>zoom(1/1.25)}>−</button>
    <span className="map-scale">{Math.round(view.scale*100)}%</span>
    <button aria-label="지도 확대" disabled={view.scale>=MAP_MAX_SCALE} onClick={()=>zoom(1.25)}>+</button>
    <button onClick={fit}>전체 보기</button><button className="map-locate" onClick={()=>{setSelected(current);centerOn(current,Math.max(1.1,camera.current.scale))}}>⊙ 내 위치</button>
   </div>
  </div>
  <div className="map-scroll" ref={viewport} aria-label="현재 지역 전체 지도 (드래그·핀치 확대/축소, 열람 전용)"
   onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={e=>{if(e.target===e.currentTarget)end(e)}}
   onPointerLeave={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))end(e)}}
   onClickCapture={e=>{if(moved.current&&e.detail!==0){e.stopPropagation();e.preventDefault()}}}
   onKeyDown={e=>{
    const dir:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]},delta=dir[e.key]
    if(!delta)return;e.preventDefault();const x=clamp(selected%m.w+delta[0],0,m.w-1),y=clamp(Math.floor(selected/m.w)+delta[1],0,m.h-1),i=y*m.w+x
    setSelected(i);centerOn(i);requestAnimationFrame(()=>viewport.current?.querySelector<HTMLButtonElement>(`[data-cell="${i}"]`)?.focus({preventScroll:true}))
   }}>
   <div className="map-stage" style={{transform:`translate(${view.x}px,${view.y}px) scale(${view.scale})`}}><MapGrid m={m} selected={selected} onSelect={setSelected}/></div>
  </div>
  <div className="map-detail" aria-live="polite">{title}</div>
  <div className="map-legend" aria-label="지도 범례">
   <span><i className="map-swatch unknown"/>미탐험</span><span><i className="map-swatch discovered"/>발견</span><span><i className="map-swatch visited"/>방문</span><span><i className="map-swatch you"/>내 위치</span><span><i className="map-swatch vision"/>5×5 시야</span>
   <span><i className="map-symbol map-monster">⚔︎</i>몬스터</span><span><i className="map-symbol map-chest">▣</i>보물</span><span><i className="map-symbol map-exit">↗</i>출입구</span><span><i className="map-symbol map-stairs">≋</i>계단</span><span><i className="map-symbol map-portal">◉</i>포탈</span><span><i className="map-symbol map-npc">◆</i>NPC</span>
  </div>
 </div>
}
function Inventory({g,close,onPotion}:{g:Game,close:()=>void,onPotion:(item:string)=>Promise<boolean>}){const{act,busy}=useGame();const[filter,setFilter]=useState('전체'),[query,setQuery]=useState(''),[sort,setSort]=useState('name'),[selected,setSelected]=useState<string|null>(null),[multi,setMulti]=useState<string[]>([]),[amount,setAmount]=useState(1),[enhMode,setEnhMode]=useState('one'),[target,setTarget]=useState(6),[working,setWorking]=useState(false);const stopping=useRef(false);useEffect(()=>()=>{stopping.current=true},[]);const town=regions[g.region].kind==='town',can=!g.battle&&!busy&&!working;const gear=g.gear.find(x=>x.id===selected),stack=selected?.startsWith('s:')?selected.slice(2):null;let comparison;try{if(gear)comparison=compareGear(g,gear.id)}catch{}
 const rows=g.gear.filter(x=>filter==='전체'||(filter==='무기'?items[x.item].slot==='weapon':filter==='방어구'&&items[x.item].slot!=='weapon')).filter(x=>items[x.item].name.includes(query)).sort((a,b)=>sort==='enh'?b.enh-a.enh:sort==='str'?b.str-a.str:sort==='ap'?b.ap-a.ap:items[a.item].name.localeCompare(items[b.item].name,'ko'))
 const consumables=Object.entries(g.stack).filter(([id])=>(filter==='전체'||filter==='소비')&&items[id].name.includes(query)).sort((a,b)=>sort==='qty'?b[1]-a[1]:items[a[0]].name.localeCompare(items[b[0]].name,'ko'))
 async function enhanceNow(e:Gear){setWorking(true);stopping.current=false;let attempts=0;while(!stopping.current){const now=useGame.getState().game;const curr=now?.gear.find(x=>x.id===e.id);if(!curr||!now)break;if(enhMode==='one'&&attempts||enhMode==='count'&&attempts>=amount||enhMode==='target'&&curr.enh>=target)break;const scroll=items[e.item].slot==='weapon'?'enhance_w':'enhance_a';if(!now.stack[scroll])break;if(!await act({kind:'enhance',id:e.id}))break;attempts++;await new Promise(r=>setTimeout(r,35))}setWorking(false);alert('강화 완료: '+attempts+'회 시도, 최종 +'+(useGame.getState().game?.gear.find(x=>x.id===e.id)?.enh??e.enh))}
 return <><div className="toolbar"><select aria-label="분류" value={filter} onChange={e=>setFilter(e.target.value)}>{['전체','무기','방어구','소비'].map(x=><option key={x}>{x}</option>)}</select><input aria-label="아이템 검색" placeholder="검색" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="정렬" value={sort} onChange={e=>setSort(e.target.value)}><option value="name">이름</option><option value="enh">강화</option><option value="str">STR</option><option value="ap">AP</option><option value="qty">수량</option></select></div><div className="inventory-list">{rows.map(e=><div className={'inv-row '+(e.id===selected?'selected':'')} key={e.id}>{town&&<input type="checkbox" aria-label={'판매 선택 '+e.id} disabled={e.locked||Object.values(g.equip).includes(e.id)} checked={multi.includes(e.id)} onChange={v=>setMulti(x=>v.target.checked?[...x,e.id]:x.filter(id=>id!==e.id))}/>}<button onClick={()=>setSelected(e.id)}><Sprite small id={items[e.item].sprite}/><span><b>+{e.enh} {items[e.item].name} {e.locked?'🔒':''}</b><small>{Object.values(g.equip).includes(e.id)?'착용 중 · ':''}{items[e.item].slot==='weapon'?`STR +${e.str} / AP +${e.ap}`:`DR ${armorDR(e)}`}</small></span></button></div>)}{consumables.map(([id,q])=><div className="inv-row" key={id}><button onClick={()=>setSelected('s:'+id)}><Sprite small id={items[id].sprite}/><span>{items[id].name}</span><b>×{q}</b></button></div>)}{!rows.length&&!consumables.length&&<p className="muted">표시할 아이템 없음</p>}</div>{town&&multi.length>0&&<button disabled={!can} onClick={()=>{if(confirm('선택한 장비를 판매할까요?')){void act({kind:'sellGear',ids:multi});setMulti([])}}}>선택 {multi.length}개 판매</button>}
 {gear&&<section className="detail-card"><h3>+{gear.enh} {items[gear.item].name}</h3><p>판매가 {n(Math.floor(items[gear.item].price/2))} G · {gear.source==='drop'?'드롭':'기본'}</p><p>{items[gear.item].slot==='weapon'?`${items[gear.item].dice?.[0]}D${items[gear.item].dice?.[1]} +${gear.enh} · STR +${gear.str} · AP ${(items[gear.item].ap??0)+gear.ap}`:`AC +${items[gear.item].ac??0} · AP ${items[gear.item].ap??0} · DR ${armorDR(gear)}`}</p>{comparison&&<div className="compare">{(['str','ac','dr','ap'] as const).map(k=><span key={k}>{k.toUpperCase()} {comparison.before[k]} → <b className={comparison.after[k]>comparison.before[k]?'up':comparison.after[k]<comparison.before[k]?'down':''}>{comparison.after[k]}</b></span>)}{<span>평균 피해 {((comparison.before.dice[0]*(comparison.before.dice[1]+1)+comparison.before.str+1)/2+comparison.before.enh+levelDamage(g.lv)).toFixed(1)} → {((comparison.after.dice[0]*(comparison.after.dice[1]+1)+comparison.after.str+1)/2+comparison.after.enh+levelDamage(g.lv)).toFixed(1)}</span>}{comparison.shieldRemoved&&<p className="error">양손 착용 시 방패 해제</p>}</div>}<div className="toolbar"><button disabled={!can||(!comparison&&!Object.values(g.equip).includes(gear.id))} onClick={()=>void act(Object.values(g.equip).includes(gear.id)?{kind:'unequip',slot:items[gear.item].slot!}:{kind:'equip',id:gear.id})}>{Object.values(g.equip).includes(gear.id)?'해제':'착용'}</button><button disabled={!can} onClick={()=>void act({kind:'lock',id:gear.id})}>{gear.locked?'잠금 해제':'잠금'}</button>{town&&<button disabled={!can||gear.locked||Object.values(g.equip).includes(gear.id)} onClick={()=>{if(confirm('판매할까요?'))void act({kind:'sellGear',ids:[gear.id]})}}>판매</button>}<button className="danger" disabled={!can||gear.locked||Object.values(g.equip).includes(gear.id)} onClick={()=>{if(confirm('버릴까요?'))void act({kind:'discardGear',id:gear.id})}}>버리기</button></div><h3>강화 · 성공률 {enhancementChance(gear.enh,items[gear.item].slot==='weapon')}%</h3><div className="toolbar"><select value={enhMode} onChange={e=>setEnhMode(e.target.value)}><option value="one">1회</option><option value="target">목표 단계</option><option value="count">주문서 수량</option></select>{enhMode!=='one'&&<input type="number" min={1} value={enhMode==='target'?target:amount} onChange={e=>(enhMode==='target'?setTarget:setAmount)(Math.max(1,Number(e.target.value)||1))}/>}{working?<button onClick={()=>stopping.current=true}>강화 중단</button>:<button disabled={!can||!g.stack[items[gear.item].slot==='weapon'?'enhance_w':'enhance_a']} onClick={()=>void enhanceNow(gear)}>강화 시작</button>}</div></section>}
 {stack&&g.stack[stack]>0&&<section className="detail-card"><h3>{items[stack].name} ×{g.stack[stack]}</h3><div className="toolbar"><input type="number" min={1} max={g.stack[stack]} value={amount} onChange={e=>setAmount(Math.max(1,Math.min(g.stack[stack],Number(e.target.value)||1)))}/>{town&&<button disabled={!can} onClick={()=>void act({kind:'sellStack',item:stack,count:Math.min(amount,g.stack[stack])})}>판매</button>}<button disabled={!can} className="danger" onClick={()=>{if(confirm('버릴까요?'))void act({kind:'discardStack',item:stack,count:Math.min(amount,g.stack[stack])})}}>버리기</button>{['red','orange','clear'].includes(stack)&&<button disabled={busy||working||!!(g.battle&&!isPlayerTurn(g))||g.hp>=playerStats(g).maxHP} onClick={()=>void onPotion(stack).then(ok=>{if(ok)close()})}>사용</button>}</div></section>}
 <button onClick={close} disabled={working}>닫기</button></>}
function Town({g}:{g:Game}){const{act,busy}=useGame();const[shop,setShop]=useState<string|null>(null),[quantity,setQuantity]=useState(1);const r=regions[g.region];useEffect(()=>setShop(null),[g.region]);return <><div className="town-hero"><Sprite id="town"/><p>안전한 마을 · 휴식 완료</p></div><h3>상점</h3><div className="shop-actions">{Object.keys(r.shops).map(k=><button className={shop===k?'active':''} key={k} onClick={()=>setShop(k)}>{k}</button>)}</div>{shop&&<section className="shop-list"><div className="toolbar"><label>구매 수량 <input type="number" min={1} max={1000} value={quantity} onChange={e=>setQuantity(Math.min(1000,Math.max(1,Number(e.target.value)||1)))}/></label></div>{r.shops[shop].map(id=><div className="shop-row" key={id}><Sprite id={items[id].sprite} small/><span>{items[id].name}<small>{n(items[id].price)} G</small></span><button disabled={busy||g.gold<items[id].price*quantity} onClick={()=>void act({kind:'buy',item:id,count:quantity})}>구매</button></div>)}</section>}<h3>필드로 나가기</h3><div className="shop-actions">{Object.entries(r.exits).map(([d,id])=><button disabled={busy} key={d} onClick={()=>void act({kind:'exit',dir:d as Dir})}>{arrows[d as Dir]} {regions[id].name}</button>)}</div></>}
function CombatResult({label,event,active=false}:{label:string,event?:CombatFeedback,active?:boolean}){return <div className={'combat-result'+(active?' action-highlight':'')}><small>{label}</small><strong className={'result-'+(event?.kind??'waiting')}>{!event?'대기':event.kind==='miss'?'빗나감':event.kind==='heal'?'+ '+n(event.amount)+' HP':(event.kind==='critical'?'치명타 ':'명중 ')+n(event.amount)+' 피해'}</strong></div>}
function BattleSummary({report:r,busy,location,onConfirm}:{report:BattleReport,busy:boolean,location:string,onConfirm:()=>void}){
 const [ready,setReady]=useState(false)
 useEffect(()=>{const timer=setTimeout(()=>setReady(true),700);return()=>clearTimeout(timer)},[])
 const s=r.stats,won=r.outcome==='victory',dead=r.outcome==='death',drops=Object.entries(r.loot)
 return <section className={'battle-summary outcome-'+r.outcome} aria-label="전투 결과">
  <div className="report-heading"><Sprite id={monsters[r.enemy].sprite} small/><div><h2>{won?'전투 승리':dead?'전투 패배':'귀환 완료'}</h2><small className={'grade-'+r.grade}>{monsters[r.enemy].name} · Lv. {n(r.lv)}</small></div></div>
  {s.partial&&<small className="muted">이전 버전에서 시작된 전투: 업그레이드 이후 통계만 표시</small>}
  <div className="report-stats">
   <div><small>가한 총 피해</small><strong>{n(s.dealt)}</strong></div><div><small>받은 총 피해</small><strong className="down">{n(s.received)}</strong></div>
   <div><small>공격 명중률</small><strong>{s.attacks?Math.round(s.hits/s.attacks*100)+'%':'—'}</strong><small>{n(s.hits)}/{n(s.attacks)} · 치명타 {n(s.criticals)}</small></div>
   <div><small>소모 물약</small><strong>{n(s.potions)}개</strong><small>HP +{n(s.healed)}</small></div>
  </div>
  {s.last&&<div className="report-last"><span>마지막 행동 · {s.last.actor==='player'?'나':'몬스터'}</span><b className={'result-'+s.last.kind}>{s.last.kind==='miss'?'빗나감':s.last.kind==='heal'?'HP +'+n(s.last.amount):(s.last.kind==='critical'?'치명타 ':'명중 ')+n(s.last.amount)+' 피해'}</b></div>}
  {won?<div className="report-rewards"><div><span>경험치</span><b className="up">+{n(r.expDelta)} EXP</b></div><div><span>골드</span><b className="gold">+{n(r.gold)} G</b></div>{r.levelUps>0&&<div><span>레벨 상승</span><b className="up">+{n(r.levelUps)} Lv.</b></div>}</div>:<div className="report-rewards"><div><span>{dead?'손실 경험치':'소모 귀환 주문서'}</span><b className={dead?'down':''}>{dead?'−'+n(Math.abs(r.expDelta))+' EXP':'1개'}</b></div></div>}
  {won&&<div className="report-loot"><h3>획득 아이템</h3><div className="report-loot-list">{drops.length?drops.map(([id,q])=><div className="report-drop" key={id}><Sprite id={items[id].sprite} small/><span>{items[id].name}</span><b>×{n(q)}</b></div>):<small>없음</small>}</div></div>}
  <button className="primary report-confirm" disabled={busy||!ready} onClick={onConfirm}>{won?'확인 · 탐험 계속':'확인 · '+location+' 이동'}</button>
 </section>
}
function LevelUp({g,from,onConfirm}:{g:Game,from:number,onConfirm:()=>void}){
 const s=playerStats(g),old=playerStats({...g,lv:from}),damage=levelDamage(g.lv)-levelDamage(from)
 return <div className="overlay level-up-overlay" role="dialog" aria-modal="true" aria-labelledby="level-up-title"><section className="modal level-up-modal"><div className="level-up-glow"><Sprite id="player"/></div><h2 id="level-up-title">LEVEL UP!</h2><strong className="level-up-level">Lv. {n(from)} → Lv. {n(g.lv)}</strong><div className="level-up-stats"><div>최대 HP <b>{n(old.maxHP)} → {n(s.maxHP)} (+{n(s.maxHP-old.maxHP)})</b></div><div>현재 HP <b>{n(g.hp)} / {n(s.maxHP)} · 전체 회복</b></div>{damage>0&&<div>레벨 피해 보너스 <b>+{n(damage)}</b></div>}<div>이월 EXP <b>{n(g.exp)}</b></div></div><button className="primary" autoFocus onClick={onConfirm}>확인</button></section></div>
}
function Adventure({g}:{g:Game}){const{act,logs,combat,pulse,busy,error,clear,leave}=useGame(),[modal,setModal]=useState<'map'|'inventory'|'stats'|'return'|'settings'|null>(null),[autoFailed,setAutoFailed]=useState(false);const scroll=useRef<HTMLDivElement>(null);const s=playerStats(g),b=g.battle,mob=getMob(g),report=g.battleReport
 const previousLevel=useRef(g.lv),[levelFrom,setLevelFrom]=useState<number|null>(null)
 useEffect(()=>{if(g.lv>previousLevel.current){const from=previousLevel.current;setLevelFrom(old=>old??from);setModal(null)}previousLevel.current=g.lv},[g.lv])
 useEffect(()=>{if(scroll.current)scroll.current.scrollTop=0},[logs,g.settings.detail])
 useEffect(()=>{if(report)setModal(null)},[!!report])
 const playerTurn=isPlayerTurn(g)
 useEffect(()=>{if(!b||playerTurn||busy||modal||levelFrom!==null||autoFailed)return;const t=setTimeout(()=>{void act({kind:'step'}).then(ok=>{if(!ok)setAutoFailed(true)})},pulse?650:b.queue.length?350:150);return()=>clearTimeout(t)},[g.revision,busy,playerTurn,modal,levelFrom,autoFailed,pulse])
 async function start(c:Parameters<typeof act>[0]){return act(c)}
 const potionReason=(i:string)=>busy||!!(b&&!playerTurn)||!!(b&&autoFailed)?'플레이어 행동 대기 중':!g.stack[i]?'보유 물약 없음':g.hp>=s.maxHP?'HP가 가득 찼습니다':''
 const usable=!busy&&playerTurn&&!autoFailed,location=regions[g.region].name+(g.floor?' B'+g.floor+'F':'')
 return <div className="app-shell"><header><div className="brand"><span>✦</span><div><b>새벽섬 연대기</b><small>Lv. {g.lv} · {g.name}</small></div></div><div className="healths"><Bar label="HP" value={g.hp} max={s.maxHP} color="#d95757"/><Bar label="EXP" value={g.exp} max={requiredEXP(g.lv)} color="#bca161"/></div><div className="gold"><span>◈</span> {n(g.gold)} G</div><button onClick={()=>setModal('settings')}>설정</button></header>
 <div className="layout"><div className="left"><StatsPanel g={g}/><button disabled={!!report} onClick={()=>setModal('inventory')}>가방 / 장비 관리</button></div><main className={'panel center'+(report?' report-center':g.map&&!b?' field-center':'')}><div className="location"><div className="eyebrow">{g.map?(g.floor?'DUNGEON':'FIELD'):'TOWN'}</div><h1>{report?'전투 결과':location}</h1><small>{report?'':g.map?`좌표 ${g.map.pos.x+1}, ${g.map.pos.y+1}`:'마을 메뉴'}</small></div>
 {report?<BattleSummary report={report} busy={busy} location={location} onConfirm={()=>void act({kind:'ackBattleReport'})}/>:b&&mob?<section className="combat"><div className={'enemy grade-frame'+(pulse==='monster'?' monster-attacking':'')}><Sprite id={monsters[mob.def].sprite}/><div className="enemy-info"><h2 className={'grade-'+mob.grade}>{monsters[mob.def].name}</h2><span>Lv. {mob.lv}</span><Bar label="몬스터 HP" value={mob.hp} max={monsterStats(mob).maxHP} color="#d95757"/></div><div className="battle-ap"><div className="ap-heading"><span>Tick {n(b.tick)} · 기준 AP {n(b.threshold)}</span><span className="command-status">{autoFailed?'처리 실패 · 다시 열기':playerTurn?'내 차례':pulse==='monster'?'몬스터 공격!':b.queue[0]==='monster'?'몬스터 차례':b.command?'내 행동 중':'AP 누적 중'}</span></div><div className="ap-bars"><Bar label="내 AP" value={b.pAP} max={b.threshold} color="#70c9a3"/><Bar label="몬스터 AP" value={b.mAP} max={b.threshold} color="#e39a68"/></div></div><div className="combat-results" aria-live="polite"><CombatResult label="내 행동" event={combat.player} active={pulse==='player'}/><CombatResult label={pulse==='monster'?'몬스터 공격!':'몬스터 행동'} event={combat.monster} active={pulse==='monster'}/></div></div><div className="battle-controls"><div className="attack-buttons"><button className="primary" disabled={!usable} onClick={()=>void start({kind:'attack',count:1})}>공격</button></div><div className="potions">{['red','orange','clear'].map(i=><button key={i} disabled={!!potionReason(i)} title={potionReason(i)||items[i].name+' 사용'} aria-label={items[i].name+' '+(g.stack[i]??0)+'개'} onClick={()=>void start({kind:'potion',item:i})}><Sprite small id={i}/>{items[i].name} {g.stack[i]??0}</button>)}</div><button disabled={!usable||b.first||!g.stack.return} onClick={()=>setModal('return')}>귀환 주문서 ({g.stack.return??0})</button></div></section>:g.map?<><Grid g={g} disabled={busy}/><div className="toolbar local-actions"><button onClick={()=>setModal('map')}>전체 지도</button><button disabled={!g.stack.return||busy} onClick={()=>setModal('return')}>귀환 ({g.stack.return??0})</button></div><div className="potions">{['red','orange','clear'].map(i=><button key={i} disabled={!!potionReason(i)} title={potionReason(i)||items[i].name+' 사용'} aria-label={items[i].name+' '+(g.stack[i]??0)+'개'} onClick={()=>void start({kind:'potion',item:i})}><Sprite small id={i}/>{g.stack[i]??0}</button>)}</div></>:<Town g={g}/>}
 {error&&<p className="error" role="alert">{error}</p>}</main><aside className="panel log"><div className="log-head"><h2>게임 기록</h2><button onClick={()=>void act({kind:'detail',value:!g.settings.detail})}>{g.settings.detail?'상세':'간략'}</button><button onClick={clear}>지우기</button></div><div className="log-content" ref={scroll}>{!logs.length&&<p className="muted">모험을 시작하세요.</p>}{logs.filter(l=>!l.detail||g.settings.detail).reverse().map((l,i)=><div className={(l.detail?'detail-log':'')+(l.color?' grade-'+l.color:'')} key={i}>{l.text}</div>)}</div></aside></div>
 <nav className="mobile-nav"><button onClick={()=>setModal('stats')}>캐릭터</button><button disabled={!!report} onClick={()=>setModal('inventory')}>가방</button><button disabled={!g.map||!!report} onClick={()=>setModal('map')}>지도</button><button onClick={()=>setModal('settings')}>설정</button></nav>
 {levelFrom!==null&&<LevelUp g={g} from={levelFrom} onConfirm={()=>setLevelFrom(null)}/>}
 {modal&&levelFrom===null&&<div className="overlay" role="dialog" aria-modal="true"><section className={'modal'+(modal==='map'?' map-modal':'')}><div className="modal-head"><h2>{{map:'전체 지도',inventory:'가방 및 장비',stats:'캐릭터 정보',return:'귀환 위치 선택',settings:'설정 및 저장'}[modal]}</h2><button onClick={()=>setModal(null)}>닫기</button></div>{modal==='map'&&g.map&&<MapView key={g.map.id} g={g}/>} {modal==='inventory'&&<Inventory g={g} close={()=>setModal(null)} onPotion={item=>start({kind:'potion',item})}/>} {modal==='stats'&&<StatsPanel g={g}/>} {modal==='return'&&<div className="return-list">{destinations(g).map(d=><button key={d.key} disabled={busy} onClick={()=>{setModal(null);if(b)void start({kind:'return',destination:d.key});else void act({kind:'return',destination:d.key})}}>{d.name}</button>)}</div>} {modal==='settings'&&<div className="settings"><p>자동 저장: 완료된 행동 단위 · IndexedDB</p><label className="report-setting"><input type="checkbox" checked={!!g.settings.skipBattleReport} disabled={busy} onChange={e=>void act({kind:'skipBattleReport',value:e.target.checked})}/> 전투 결과 화면 생략</label><button disabled={busy} onClick={()=>void saveSlot(g,g.revision).then(()=>alert('저장 완료')).catch(e=>alert(String(e)))}>수동 저장</button><button disabled={busy} onClick={()=>download(g)}>JSON 백업</button><button disabled={busy} onClick={leave}>캐릭터 선택으로</button></div>}</section></div>}
 </div>
}
function App(){const g=useGame(x=>x.game);return g?<Adventure key={g.id} g={g}/>:<Start/>}
createRoot(document.getElementById('root')!).render(<App/>)
