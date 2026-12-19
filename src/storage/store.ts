import {create} from 'zustand'
import {B} from '../data/catalog'
import type {Actor,CombatFeedback,Game,Log} from '../engine/types'
import {dispatch,newGame,type Command} from '../engine/game'
import {reveal} from '../engine/map'
import {listSlots,saveSlot,deleteSlot,validateGame} from './save'
type Store={game:Game|null,slots:Game[],logs:Log[],combat:Partial<Record<Actor,CombatFeedback>>,pulse:Actor|null,busy:boolean,error:string,refresh:()=>Promise<void>,open:(g:Game)=>Promise<void>,create:(name:string)=>Promise<void>,remove:(id:string)=>Promise<void>,import:(value:unknown)=>Promise<void>,act:(c:Command)=>Promise<boolean>,leave:()=>void,clear:()=>void}
export const useGame=create<Store>((set,get)=>({
 game:null,slots:[],logs:[],combat:{},pulse:null,busy:false,error:'',
 refresh:async()=>{try{set({slots:await listSlots()})}catch(e){set({error:String(e)})}},
 open:async(g)=>{if(get().busy)return;set({busy:true,error:''});try{let game=validateGame(g);if(game.map)reveal(game.map);if(game.battle?.command){const before=game.revision;game=dispatch(game,{kind:'stop'}).game;await saveSlot(game,before)}set({game,logs:[],combat:{},pulse:null,busy:false,error:''})}catch(e){set({busy:false,error:String(e)})}},
 create:async(name)=>{try{const id=crypto.randomUUID(),seed=crypto.getRandomValues(new Uint32Array(1))[0],game=newGame(name,seed,id);await saveSlot(game);set({game,logs:[],combat:{},pulse:null,error:''});await get().refresh()}catch(e){set({error:String(e)})}},
 remove:async(id)=>{try{await deleteSlot(id);await get().refresh()}catch(e){set({error:String(e)})}},
 import:async(value)=>{try{let game=validateGame(value);if(game.map)reveal(game.map);if(game.battle?.command)game=dispatch(game,{kind:'stop'}).game;game.id=crypto.randomUUID();game.revision=0;await saveSlot(game);set({game,logs:[],combat:{},pulse:null,error:''});await get().refresh()}catch(e){set({error:String(e)})}},
 act:async(c)=>{const {game,busy}=get();if(!game||busy)return false;set({busy:true,error:''});try{const result=dispatch(game,c);await saveSlot(result.game,game.revision);set(s=>{const combat:Store['combat']=game.battle&&result.game.battle?{...s.combat}:{};let pulse:Actor|null=null;if(result.game.battle)for(const entry of result.logs)if(entry.combat){combat[entry.combat.actor]=entry.combat;pulse=entry.combat.actor}return {game:result.game,logs:[...s.logs,...result.logs].slice(-B.logLimit),combat,pulse,busy:false}});return true}catch(e){set({busy:false,error:e instanceof Error?e.message:String(e)});return false}},
 leave:()=>{if(!get().busy){set({game:null,logs:[],combat:{},pulse:null,error:''});void get().refresh()}},
 clear:()=>set({logs:[]})
}))
