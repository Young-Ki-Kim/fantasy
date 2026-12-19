import {test,expect,type Page} from '@playwright/test'
import {newGame,startBattle,resolveAttack} from '../../src/engine/game'
import {enter,idx} from '../../src/engine/map'
import {monsters} from '../../src/data/catalog'
import {playerStats,monsterStats} from '../../src/engine/stats'
test('new slot, initial stats, field navigation, map, save and reopen',async({page})=>{
 await page.goto('/');await page.getByRole('textbox',{name:'캐릭터 이름'}).fill('플레이 테스트');await page.getByRole('button',{name:'새 모험 시작'}).click();await expect(page.getByRole('heading',{name:'새벽섬 마을',level:1})).toBeVisible();await expect(page.locator('header')).toContainText('Lv. 1')
 await page.getByRole('button',{name:'↑ 새벽섬 초원'}).click();await expect(page.getByRole('heading',{name:'새벽섬 초원'})).toBeVisible();await expect(page.locator('.grid .tile')).toHaveCount(25);await expect(page.locator('.grid button.adjacent')).toHaveCount(8);await expect(page.locator('.grid .observed')).toHaveCount(16);await expect(page.locator('.grid .observed button')).toHaveCount(0)
 await page.getByRole('button',{name:'전체 지도',exact:true}).click();await expect(page.locator('.map-cell')).toHaveCount(900)
 await expect(page.locator('.map-cell.you')).toHaveCount(1);await expect(page.locator('.map-vision')).toBeVisible()
 await expect(page.locator('.map-cell.discovered').first()).toBeAttached()
 await expect(page.locator('.map-cell.unknown').first()).toHaveText('')
 const map=page.locator('.map-scroll'),player=page.locator('.map-cell.you')
 const a=(await map.boundingBox())!,b=(await player.boundingBox())!
 expect(Math.abs(a.x+a.width/2-b.x-b.width/2)).toBeLessThan(2)
 expect(Math.abs(a.y+a.height/2-b.y-b.height/2)).toBeLessThan(2)
 await page.getByRole('button',{name:'전체 보기',exact:true}).click()
 await page.getByRole('button',{name:'지도 확대'}).click()
 await page.getByRole('button',{name:'⊙ 내 위치'}).click()
 await expect(page.locator('.map-detail')).toContainText('현재 위치')
 await page.locator('.modal-head button').click()
 await page.reload();await expect(page.getByRole('heading',{name:'새벽섬 연대기'})).toBeVisible();await page.getByRole('button',{name:/플레이 테스트/}).click();await expect(page.getByRole('heading',{name:'새벽섬 초원'})).toBeVisible()
})
async function fitsViewport(page:Page){
 const dim=await page.evaluate(()=>({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,vw:window.innerWidth,vh:window.innerHeight}))
 expect(dim.width).toBeLessThanOrEqual(dim.vw+1)
 expect(dim.height).toBeLessThanOrEqual(dim.vh+1)
}
async function visibleWithinScreen(page:Page,selector:string){
 const box=await page.locator(selector).boundingBox()
 const size=page.viewportSize()!
 expect(box).not.toBeNull()
 expect(box!.x).toBeGreaterThanOrEqual(-1)
 expect(box!.y).toBeGreaterThanOrEqual(-1)
 expect(box!.x+box!.width).toBeLessThanOrEqual(size.width+1)
 expect(box!.y+box!.height).toBeLessThanOrEqual(size.height+1)
}
for(const viewport of [{width:320,height:568},{width:360,height:640},{width:390,height:844},{width:430,height:932}]){
 test(`mobile ${viewport.width}x${viewport.height}: town, field, map and combat stay in the viewport`,async({page})=>{
  await page.setViewportSize(viewport)
  await page.addInitScript(()=>{
   const original=crypto.getRandomValues.bind(crypto)
   Object.defineProperty(crypto,'getRandomValues',{value:(buffer:Uint32Array)=>{
    if(buffer instanceof Uint32Array&&buffer.length===1){buffer[0]=1;return buffer}
    return original(buffer)
   }})
  })
  await page.goto('/')
  await fitsViewport(page)
  await page.getByRole('textbox',{name:'캐릭터 이름'}).fill('모바일')
  await page.getByRole('button',{name:'새 모험 시작'}).click()
  await expect(page.getByRole('heading',{name:'새벽섬 마을',level:1})).toBeVisible()
  await fitsViewport(page)
  await visibleWithinScreen(page,'.mobile-nav')
  await visibleWithinScreen(page,'.center .shop-actions:last-child')
  await page.getByRole('button',{name:'↑ 새벽섬 초원'}).click()
  await expect(page.locator('.grid .tile')).toHaveCount(25);await expect(page.locator('.grid button.adjacent')).toHaveCount(8);await expect(page.locator('.grid .observed')).toHaveCount(16);await expect(page.locator('.grid .observed button')).toHaveCount(0)
  await fitsViewport(page)
  for(const selector of ['header','.grid','.local-actions','.potions','.log','.mobile-nav']) await visibleWithinScreen(page,selector)
  expect(await page.locator('.center').evaluate(el=>el.scrollHeight-el.clientHeight)).toBeLessThanOrEqual(1)
  if(viewport.width===390) await page.screenshot({path:'test-results/mobile-field.png'})
  await page.getByRole('button',{name:'전체 지도',exact:true}).click()
  await expect(page.locator('.map-cell')).toHaveCount(900)
  await page.getByRole('button',{name:'전체 보기',exact:true}).click()
  const area=(await page.locator('.map-scroll').boundingBox())!,whole=(await page.locator('.whole-map').boundingBox())!
  expect(whole.width).toBeLessThanOrEqual(area.width+1)
  expect(whole.height).toBeLessThanOrEqual(area.height+1)
  await visibleWithinScreen(page,'.map-legend')
  await visibleWithinScreen(page,'.map-controls')
  await fitsViewport(page)
  await page.locator('.modal-head button').click()
  await page.locator('.grid button[class*="grade-"]').first().click()
  await expect(page.locator('.combat')).toBeVisible()
  await fitsViewport(page)
  for(const selector of ['.enemy','.attack-buttons','.potions','.battle-controls > button','.log','.mobile-nav']) await visibleWithinScreen(page,selector)
  expect(await page.locator('.center').evaluate(el=>el.scrollHeight-el.clientHeight)).toBeLessThanOrEqual(1)
  if(viewport.width===390) await page.screenshot({path:'test-results/mobile-combat.png'})
 })
}
test('landscape mobile shows navigation and both panels without page overflow',async({page})=>{
 await page.setViewportSize({width:667,height:375})
 await page.goto('/')
 await page.getByRole('textbox',{name:'캐릭터 이름'}).fill('가로')
 await page.getByRole('button',{name:'새 모험 시작'}).click()
 await page.getByRole('button',{name:'↑ 새벽섬 초원'}).click()
 await expect(page.locator('.grid .tile')).toHaveCount(25);await expect(page.locator('.grid button.adjacent')).toHaveCount(8);await expect(page.locator('.grid .observed')).toHaveCount(16);await expect(page.locator('.grid .observed button')).toHaveCount(0)
 await fitsViewport(page)
 for(const selector of ['header','.center','.grid','.local-actions','.potions','.log','.mobile-nav']) await visibleWithinScreen(page,selector)
})

test('combat control row remains present and result requires explicit confirmation',async({page})=>{
 const g=newGame('결과 확인',123,'result-guard');enter(g,'START_FIELD',0);const i=idx(g.map!,g.map!.pos)
 const mob={id:'result-guard-mob',def:'hare',grade:'NORMAL' as const,lv:monsters.hare.baseLevel,hp:1,unique:false};g.map!.cells[i]={kind:'MONSTER',mob};startBattle(g,i,[]);g.battle!.turn='player'
 for(let seed=1;seed<1000;seed++){if(resolveAttack({rng:seed},playerStats(g),monsterStats(mob)).hit){g.rng=seed;break}}
 await page.setViewportSize({width:390,height:844});await page.goto('/')
 await page.locator('input[type=file]').setInputFiles({name:'result.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(g))})
 await expect(page.locator('.combat')).toBeVisible();await expect(page.locator('.command-status')).toBeVisible();await expect(page.locator('.attack-buttons button')).toHaveCount(1);await expect(page.getByRole('button',{name:'계속',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'중단',exact:true})).toHaveCount(0)
 await page.getByRole('button',{name:'공격',exact:true}).click()
 await expect(page.getByRole('heading',{name:'전투 승리'})).toBeVisible()
 const confirm=page.getByRole('button',{name:'확인 · 탐험 계속'})
 await expect(confirm).toBeDisabled()
 await expect(confirm).toBeEnabled()
 await expect(page.locator('.battle-summary')).toBeVisible()
 await expect(page.locator('.grid')).toHaveCount(0)
 await confirm.click();await expect(page.locator('.grid')).toBeVisible()
})
