import {create} from 'zustand'
import {B} from '../data/catalog'
import type {Game,Log} from '../engine/types'
import {dispatch,newGame,type Command} from '../engine/game'
import {listSlots,saveSlot,deleteSlot,validateGame} from './save'
type Store={game:Game|null,slots:Game[],logs:Log[],busy:boolean,error:string,refresh:()=>Promise<void>,open:(g:Game)=>void,create:(name:string)=>Promise<void>,remove:(id:string)=>Promise<void>,import:(value:unknown)=>Promise<void>,act:(c:Command)=>Promise<boolean>,leave:()=>void,clear:()=>void}
export const useGame=create<Store>((set,get)=>({
 game:null,slots:[],logs:[],busy:false,error:'',
 refresh:async()=>{try{set({slots:await listSlots()})}catch(e){set({error:String(e)})}},
 open:(g)=>{try{set({game:validateGame(g),logs:[],error:''})}catch(e){set({error:String(e)})}},
 create:async(name)=>{try{const id=crypto.randomUUID(),seed=crypto.getRandomValues(new Uint32Array(1))[0],game=newGame(name,seed,id);await saveSlot(game);set({game,logs:[],error:''});await get().refresh()}catch(e){set({error:String(e)})}},
 remove:async(id)=>{try{await deleteSlot(id);await get().refresh()}catch(e){set({error:String(e)})}},
 import:async(value)=>{try{const game=validateGame(value);game.id=crypto.randomUUID();game.revision=0;await saveSlot(game);set({game,logs:[],error:''});await get().refresh()}catch(e){set({error:String(e)})}},
 act:async(c)=>{const {game,busy}=get();if(!game||busy)return false;set({busy:true,error:''});try{const result=dispatch(game,c);await saveSlot(result.game,game.revision);set(s=>({game:result.game,logs:[...s.logs,...result.logs].slice(-B.logLimit),busy:false}));return true}catch(e){set({busy:false,error:e instanceof Error?e.message:String(e)});return false}},
 leave:()=>{if(!get().busy){set({game:null,logs:[],error:''});void get().refresh()}},
 clear:()=>set({logs:[]})
}))
