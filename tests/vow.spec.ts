import { test, expect } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

test('the first hall yields a blessing, opens its gate and saves the next room', async ({ page }) => {
  test.setTimeout(75000)
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.setViewportSize({ width: 850, height: 570 })
  await page.goto('/vow/')
  await page.getByRole('button', { name: '遊び方' }).click()
  await expect(page.getByRole('dialog')).toContainText('灰葬')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '巡礼を始める' }).click()
  await expect(page.locator('#area')).toHaveText('灰の修道院')
  await page.keyboard.down('j')
  await expect(page.locator('#ignite i')).not.toHaveText('♦0', { timeout: 12000 })
  await page.keyboard.press('k')
  await expect(page.locator('#ignite em')).not.toBeEmpty()
  await page.keyboard.press('e')
  await expect(page.locator('#frostBtn em')).not.toBeEmpty()
  await expect(page.locator('.choice')).toHaveCount(3, { timeout: 40000 })
  await page.keyboard.up('j')
  const blessing = await page.locator('.choice strong').first().innerText()
  await page.locator('.choice').first().click()
  await expect(page.locator('#objective')).toContainText('北の門へ')
  await page.keyboard.press('i')
  await expect(page.getByRole('dialog')).toContainText(blessing)
  await expect(page.locator('#content .item')).not.toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.keyboard.down('j')
  await expect(page.locator('#objective')).toContainText('第 2 間', { timeout: 14000 })
  await page.keyboard.up('j')
  await page.reload()
  await page.getByRole('button', { name: '巡礼を続ける' }).click()
  await expect(page.locator('#objective')).toContainText('第 2 間')
  await page.keyboard.press('i')
  await expect(page.getByRole('dialog')).toContainText(blessing)
  expect(errors).toEqual([])
})
test('offline phone can use skills and pause, then return to the title', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    offline: true,
  })
  const page = await context.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(pathToFileURL(resolve('dist/VowOfCinders.html')).href)
  await expect(page.locator('#home')).toHaveCSS('background-image', /data:image\/png/)
  await page.getByRole('button', { name: '巡礼を始める' }).tap()
  await page.getByRole('button', { name: '連斬' }).tap()
  await expect(page.locator('#ignite i')).not.toHaveText('♦0', { timeout: 6500 })
  await page.getByRole('button', { name: '霜環' }).tap()
  await expect(page.locator('#frostBtn em')).not.toBeEmpty()
  await page.getByRole('button', { name: '回避' }).tap()
  await expect(page.locator('#evade em')).not.toBeEmpty()
  await page.getByRole('button', { name: '一時停止' }).tap()
  await page.getByRole('button', { name: '表紙に戻る' }).tap()
  await expect(page.getByRole('button', { name: '巡礼を続ける' })).toBeVisible()
  expect(errors).toEqual([])
  await context.close()
})
