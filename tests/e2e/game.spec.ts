import {test,expect} from '@playwright/test'
test('new slot, initial stats, field navigation, map, save and reopen',async({page})=>{
 await page.goto('/');await page.getByRole('textbox',{name:'캐릭터 이름'}).fill('플레이 테스트');await page.getByRole('button',{name:'새 모험 시작'}).click();await expect(page.getByRole('heading',{name:'새벽섬 마을',level:1})).toBeVisible();await expect(page.locator('header')).toContainText('Lv. 1')
 await page.getByRole('button',{name:'↑ 새벽섬 초원'}).click();await expect(page.getByRole('heading',{name:'새벽섬 초원'})).toBeVisible();await expect(page.locator('.grid .tile')).toHaveCount(9)
 await page.getByRole('button',{name:'전체 지도',exact:true}).click();await expect(page.locator('.map-cell')).toHaveCount(900);await page.locator('.modal-head button').click()
 await page.reload();await expect(page.getByRole('heading',{name:'새벽섬 연대기'})).toBeVisible();await page.getByRole('button',{name:/플레이 테스트/}).click();await expect(page.getByRole('heading',{name:'새벽섬 초원'})).toBeVisible()
})
test('mobile layout has touch controls without horizontal overflowing viewport',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByRole('textbox',{name:'캐릭터 이름'}).fill('모바일');await page.getByRole('button',{name:'새 모험 시작'}).click();await page.getByRole('button',{name:'↑ 새벽섬 초원'}).click();await expect(page.locator('.mobile-nav')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);await page.screenshot({path:'test-results/mobile.png',fullPage:true})
})
