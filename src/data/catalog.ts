import raw from './content.json'
import config from './balance.json'
import type {ItemDef,MobDef,Region,Grade,Loot,MobType} from '../engine/types'
export const B=config
export const items=raw.items as unknown as Record<string,ItemDef>
export const monsters=raw.monsters as unknown as Record<string,MobDef>
export const regions=raw.regions as unknown as Record<string,Region>
export const commonLoot=raw.commonLoot as unknown as Loot[]
export const gradeLoot=raw.gradeLoot as unknown as Record<Grade,Loot[]>
export const typeLoot=raw.typeLoot as unknown as Record<MobType,Loot[]>
export const randomGearLoot=raw.randomGearLoot
