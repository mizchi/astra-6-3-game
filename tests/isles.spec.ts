import { expect, test } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

test.use({ viewport: { width: 1280, height: 740 } })
test('seeds change the living archipelago, survive a reload and split at the removed island', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/isles/')
  const total = page.locator('#total')
  await expect(total).toHaveText('0 / 8')
  const taps = [
    [640, 413, '暁の風車丘'],
    [452, 375, '琥珀の森'],
    [866, 352, '虹鯨の庭'],
  ] as const
  for (const [x, y, title] of taps) {
    await page.mouse.click(x, y)
    await expect(page.getByRole('status')).toContainText(title, { timeout: 9500 })
    await page.waitForTimeout(750)
  }
  await page.reload()
  await expect(total).toHaveText('3 / 8')
  await page.getByRole('button', { name: /星渡り 6/ }).click()
  await expect(page.locator('#caught')).toHaveText('0 / 6')
  await page.keyboard.down('d')
  await expect(page.locator('#seconds')).not.toHaveText('10.0')
  await page.keyboard.up('d')
  await page.keyboard.press('r')
  await expect(page.locator('#seconds')).toHaveText('10.0')
  await page.keyboard.press('Escape')
  await expect(page.locator('#race')).not.toBeVisible()
  await expect(total).toHaveText('3 / 8')
  await page.getByRole('button', { name: '海図を開く' }).click()
  await expect(page.getByText(/虹鯨の庭/)).toHaveCount(3)
  await page.getByRole('button', { name: '1 番の島をほどく' }).click()
  await expect(total).toHaveText('5 / 8')
  await page.getByRole('button', { name: '島の図鑑' }).click()
  await expect(page.locator('#progress')).toContainText('共存　2 / 8')
  await page.keyboard.press('Escape')
  await page.keyboard.press('m')
  await page.getByLabel('海の番号').fill('514')
  await page.getByText('移動', { exact: true }).click()
  await expect(page).toHaveURL(/sea=514/)
  await expect(total).toHaveText('0 / 8')
  expect(errors).toEqual([])
})
test('a freehand flight around the sun creates an island without tapping a seed', async ({ page }) => {
  await page.goto('/isles/')
  await expect(page.locator('#position')).toContainText('E')
  await page.mouse.move(640, 485)
  await page.mouse.down()
  for (const [x, y] of [
    [770, 458],
    [766, 360],
    [522, 361],
    [513, 475],
    [658, 490],
  ])
    await page.mouse.move(x, y, { steps: 4 })
  await page.mouse.up()
  await expect(page.locator('#total')).toHaveText('1 / 8', { timeout: 10000 })
  await page.keyboard.press('z')
  await expect(page.getByRole('button', { name: '最後の島をほどく' })).toBeDisabled()
  await page.getByRole('button', { name: '島の図鑑' }).click()
  await expect(page.locator('#progress')).toHaveText('発見　1 / 8　　共存　0 / 8')
})
test('touch and the offline copy', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    offline: true,
  })
  const page = await context.newPage()
  await page.goto(pathToFileURL(resolve('dist/WovenTides.html')).href)
  await expect(page.locator('#position')).toContainText('E')
  await page.touchscreen.tap(195, 487)
  await expect(page.locator('#total')).toHaveText('1 / 8', { timeout: 9000 })
  await page.getByRole('button', { name: '見渡す' }).tap()
  await expect(page.getByRole('button', { name: '見渡す' })).toHaveAttribute('aria-pressed', 'true')
  await context.close()
})

test('touching the high stars freezes the clock and unlocks night flight without adding islands', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    offline: true,
  })
  const page = await context.newPage()
  const url = pathToFileURL(resolve('dist/WovenTides.html')).href
  await page.goto(url + '?stars=3')
  await expect(page.locator('#caught')).toHaveText('0 / 3')
  await expect(page.locator('#seconds')).toHaveText('10.0')
  await page.touchscreen.tap(242, 424)
  await expect(page.locator('#caught')).toHaveText('1 / 3')
  await expect(page.locator('#field')).toBeVisible()
  const held = await page.locator('#seconds').innerText()
  await page.touchscreen.tap(141, 390)
  await expect(page.locator('#caught')).toHaveText('2 / 3')
  await expect(page.locator('#seconds')).toHaveText(held)
  await page.touchscreen.tap(153, 487)
  await expect(page.locator('#results')).toContainText('夜航を解放')
  await page.getByRole('button', { name: '次の海へ' }).tap()
  await expect(page.locator('#caught')).toHaveText('0 / 6')
  await page.getByRole('button', { name: '元の海へ' }).tap()
  await page.goto(url)
  await expect(page.locator('#total')).toHaveText('0 / 8')
  await page.getByRole('button', { name: '島の図鑑' }).tap()
  await expect(page.locator('#best')).toContainText('3 星')
  await page.getByRole('button', { name: '昼の海に戻す' }).tap()
  await expect(page.locator('dialog')).not.toBeVisible()
  await context.close()
})

test('the southern star on the nine-star course can be clicked without leaving the race', async ({
  page,
}) => {
  await page.goto('/isles/?stars=9')
  await expect(page.locator('#caught')).toHaveText('0 / 9')
  await page.mouse.click(710, 605)
  await expect(page.locator('#caught')).toHaveText('1 / 9', { timeout: 7500 })
  await expect(page.locator('#race')).toBeVisible()
})
