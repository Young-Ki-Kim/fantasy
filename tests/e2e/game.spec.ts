import {test,expect,type Page} from '@playwright/test'
import {newGame,startBattle,resolveAttack,addItem} from '../../src/engine/game'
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
  await expect(page.locator('.mini-map')).toHaveCount(0)
  await page.getByRole('button',{name:'↑ 새벽섬 초원'}).click()
  await expect(page.locator('.grid .tile')).toHaveCount(25);await expect(page.locator('.grid button.adjacent')).toHaveCount(8);await expect(page.locator('.grid .observed')).toHaveCount(16);await expect(page.locator('.grid .observed button')).toHaveCount(0)
  await fitsViewport(page)
  for(const selector of ['header','.grid','.local-actions','.potions','.log','.mobile-nav']) await visibleWithinScreen(page,selector)
  expect(await page.locator('.center').evaluate(el=>el.scrollHeight-el.clientHeight)).toBeLessThanOrEqual(1)
  await expect(page.locator('.mini-map')).toBeVisible();await visibleWithinScreen(page,'.mini-map')
  const gridBox=(await page.locator('.grid').boundingBox())!,miniBox=(await page.locator('.mini-map').boundingBox())!
  expect(miniBox.y).toBeGreaterThanOrEqual(gridBox.y+gridBox.height-1)
  if(viewport.width===390) await page.screenshot({path:'test-results/mobile-field.png'})
  await page.getByRole('button',{name:'미니맵 · 전체 지도 열기'}).click()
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
  await expect(page.locator('.mini-map')).toHaveCount(0)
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
 for(const selector of ['header','.center','.grid','.local-actions','.potions','.log','.mobile-nav','.mini-map']) await visibleWithinScreen(page,selector)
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


test('town sale menu: visible unit and total prices, single/bulk gear and stack transactions',async({page})=>{
 const g=newGame('판매 확인',123,'sale-guard');addItem(g,'sword',2,'drop',1);addItem(g,'helmet',1,'drop',1);g.gear[7].locked=true
 await page.setViewportSize({width:390,height:844});await page.goto('/')
 await page.locator('input[type=file]').setInputFiles({name:'sale.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(g))})
 await page.getByRole('button',{name:'아이템 판매',exact:true}).click()
 const panel=page.locator('.sell-panel')
 await expect(panel.locator('.sale-gear')).toHaveCount(2)
 await expect(panel.locator('.sale-gear').first()).toContainText('500 G')
 await expect(panel.locator('.sale-gear').last()).toContainText('250 G')
 await panel.locator('.sale-gear input').first().check()
 await panel.locator('.sale-gear input').last().check()
 await expect(panel.locator('.sale-summary').last()).toContainText('750 G')
 page.once('dialog',d=>d.accept());await panel.getByRole('button',{name:'선택 판매',exact:true}).click()
 await expect(panel.locator('.sale-gear')).toHaveCount(0);await expect(panel.locator('.sale-summary').first()).toContainText('750 G')
 const potion=panel.locator('.sale-stack').filter({hasText:'HP 회복 물약'})
 const saleInput=potion.getByRole('spinbutton')
 await saleInput.fill('');await expect(saleInput).toHaveValue('');await expect(potion.getByRole('button',{name:'판매',exact:true})).toBeDisabled()
 await saleInput.fill('11');await expect(potion.getByRole('button',{name:'판매',exact:true})).toBeDisabled()
 await saleInput.fill('3');await expect(potion).toContainText('합계 75 G')
 page.once('dialog',d=>d.accept());await potion.getByRole('button',{name:'판매',exact:true}).click()
 await expect(potion).toContainText('보유 7개');await expect(panel.locator('.sale-summary').first()).toContainText('825 G')
 await fitsViewport(page)
 await page.locator('.modal-head button').click()
 await page.getByRole('button',{name:'↑ 새벽섬 초원'}).click()
 await expect(page.getByRole('button',{name:'아이템 판매',exact:true})).toHaveCount(0);await expect(page.locator('.mini-map')).toBeVisible()
})


test('enhancement controls only in town, field gear details show restriction',async({page})=>{
 const g=newGame('강화 확인',456,'enhance-town');g.gold=200
 await page.setViewportSize({width:390,height:844});await page.goto('/')
 await page.locator('input[type=file]').setInputFiles({name:'enhance.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(g))})
 await page.getByRole('button',{name:'장비 강화',exact:true}).click()
 await page.locator('.inventory-list .inv-row button').filter({hasText:'검'}).click()
 await expect(page.getByRole('button',{name:'강화 시작',exact:true})).toBeEnabled()
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'강화 시작',exact:true}).click()
 await expect(page.locator('.detail-card h3').first()).toContainText('+1 검')
 await page.locator('.modal-head button').click()
 await page.getByRole('button',{name:'↑ 새벽섬 초원'}).click()
 await page.getByRole('button',{name:'가방',exact:true}).click()
 await page.locator('.inventory-list .inv-row button').filter({hasText:'검'}).click()
 await expect(page.getByText('강화는 마을에서만 가능합니다.',{exact:true})).toBeVisible()
 await expect(page.getByRole('button',{name:'강화 시작',exact:true})).toHaveCount(0)
})


test('numeric inputs preserve cleared values and accept single-digit enhancement targets and counts',async({page})=>{
 const g=newGame('입력값 확인',456,'numeric-draft');g.gold=500
 await page.setViewportSize({width:390,height:844});await page.goto('/')
 await page.locator('input[type=file]').setInputFiles({name:'numeric.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(g))})
 await page.getByRole('button',{name:'장비 강화',exact:true}).click()
 await page.locator('.inventory-list .inv-row button').filter({hasText:'검'}).click()
 const mode=page.getByRole('combobox',{name:'강화 방식'}),start=page.getByRole('button',{name:'강화 시작',exact:true})
 await mode.selectOption('count')
 const count=page.getByRole('spinbutton',{name:'강화 시도 횟수'})
 await expect(count).toHaveValue('1');await count.fill('');await expect(count).toHaveValue('');await expect(start).toBeDisabled()
 for(const invalid of ['0','-1','1.5','1e2']){await count.fill(invalid);await expect(start).toBeDisabled()}
 await count.fill('2');await expect(count).toHaveValue('2');await expect(start).toBeEnabled()
 page.on('dialog',d=>d.accept())
 await start.click()
 await expect(page.locator('.detail-card h3').first()).toContainText('+2 검')
 await expect(start).toBeEnabled()
 await mode.selectOption('target')
 const target=page.getByRole('spinbutton',{name:'목표 강화 단계'})
 await expect(target).toHaveValue('6');await target.fill('');await expect(target).toHaveValue('');await expect(start).toBeDisabled()
 await target.fill('1');await expect(start).toBeDisabled()
 await target.fill('3');await expect(target).toHaveValue('3');await expect(start).toBeEnabled()
 await start.click();await expect(page.locator('.detail-card h3').first()).toContainText('+3 검')
 await expect(page.locator('.detail-card')).toContainText('보유 200 G');await expect(start).toBeDisabled()
 await page.locator('.inventory-list .inv-row button').filter({hasText:'HP 회복 물약'}).click()
 const discard=page.getByRole('spinbutton',{name:'버릴 수량'}),discardButton=page.getByRole('button',{name:'버리기',exact:true})
 await discard.fill('');await expect(discard).toHaveValue('');await expect(discardButton).toBeDisabled()
 await discard.fill('2');await expect(discardButton).toBeEnabled()
 await page.locator('.modal-head button').click()
 await page.getByRole('button',{name:'잡화상 구매',exact:true}).click()
 const shop=page.locator('.shop-list'),buy=shop.getByRole('spinbutton',{name:'구매 수량'})
 await buy.fill('');await expect(buy).toHaveValue('');await expect(shop.getByRole('button',{name:'구매',exact:true}).first()).toBeDisabled()
 await buy.fill('2');await expect(shop.getByRole('button',{name:'구매',exact:true}).first()).toBeEnabled()
})
