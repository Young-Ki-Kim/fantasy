import {useLayoutEffect,useRef} from 'react'
import {idx,VIEW_RADIUS} from './engine/map'
import type {MapState} from './engine/types'

// Read only the last revealed snapshot. No movement or RNG is triggered by the preview.
export function MiniMap({m,onOpen}:{m:MapState,onOpen:()=>void}){
 const ref=useRef<HTMLCanvasElement>(null)
 useLayoutEffect(()=>{
  const canvas=ref.current,ctx=canvas?.getContext('2d')
  if(!canvas||!ctx)return
  const step=10,w=m.w*step,h=m.h*step,current=idx(m,m.pos),visited=new Set(m.visited??[current])
  canvas.width=w;canvas.height=h
  ctx.fillStyle='#101719';ctx.fillRect(0,0,w,h)
  for(let i=0;i<m.w*m.h;i++){
   const x=(i%m.w)*step,y=Math.floor(i/m.w)*step,known=Object.hasOwn(m.seen,i)
   ctx.fillStyle=known?(visited.has(i)?'#548f81':'#899793'):'#283034'
   ctx.fillRect(x,y,step-1,step-1)
   if(!known||i===current)continue
   const c=m.seen[i]
   if(c){
    ctx.fillStyle=c.kind==='MONSTER'?'#ff646a':c.kind==='CHEST'?'#ffb94f':c.kind==='NPC'?'#bba7ff':'#69baff'
    ctx.fillRect(x+1,y+1,step-3,step-3)
   }
  }
  const l=Math.max(0,m.pos.x-VIEW_RADIUS),t=Math.max(0,m.pos.y-VIEW_RADIUS),r=Math.min(m.w-1,m.pos.x+VIEW_RADIUS),b=Math.min(m.h-1,m.pos.y+VIEW_RADIUS)
  ctx.strokeStyle='#c6f5ea';ctx.lineWidth=2;ctx.strokeRect(l*step+1,t*step+1,(r-l+1)*step-2,(b-t+1)*step-2)
  // Enlarge the player marker relative to other glyphs, including at map edges.
  const px=m.pos.x*step+step/2,py=m.pos.y*step+step/2
  ctx.beginPath();ctx.arc(px,py,step*.7,0,Math.PI*2);ctx.fillStyle='#ffdb78';ctx.fill();ctx.strokeStyle='#362716';ctx.lineWidth=1.5;ctx.stroke()
 },[m])
 return <button type="button" className="mini-map" onClick={onOpen} aria-label="미니맵 · 전체 지도 열기" title="전체 지도 열기"><canvas ref={ref} aria-hidden="true"/></button>
}
