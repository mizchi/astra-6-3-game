// Turn the production entry into a portable file without any runtime network requests.
import { readFileSync, writeFileSync } from 'node:fs'

const read = (path) => readFileSync('dist/' + path, 'utf8')
const mime = { png: 'image/png', svg: 'image/svg+xml', woff: 'font/woff', woff2: 'font/woff2' }
function dataURL(path) {
  const type = mime[path.split('.').pop()]
  if (!type) throw new Error('Unrecognized asset ' + path)
  return 'data:' + type + ';base64,' + readFileSync('dist/' + path).toString('base64')
}
const credits = ['three', '@fontsource/anton', '@fontsource/barlow-condensed']
  .map((name) => name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8'))
  .join('\n\n')
writeFileSync('dist/licenses.txt', credits)
function pack(folder, output) {
  const html = read(folder + 'index.html')
    .replace(/<link rel="preload"[^>]+>/, '')
    .replace('./mark.svg', () => dataURL('mark.svg'))
    .replace(/<link rel="stylesheet"[^>]* href="([^"]+)"[^>]*>/, (_, path) => {
      const css = read(folder + path)
        .replaceAll('url(../cover.png)', () => 'url(' + dataURL('cover.png') + ')')
        .replace(/url\(\.\/([^)]+)\)/g, (_, asset) => 'url(' + dataURL(folder + 'assets/' + asset) + ')')
      return '<style>' + css + '</style>'
    })
    .replace(
      /<script type="module"[^>]* src="([^"]+)"><\/script>/,
      (_, path) =>
        '<script type="module">' +
        read(folder + path).replaceAll('</script', '<\\/script') +
        '</script>',
    )
    .replace('</body>', () => '<template id="licenses">' + credits + '</template></body>')
  if (html.includes('/assets/') || html.includes('/cover.png'))
    throw new Error('Incomplete offline build')
  writeFileSync('dist/' + output, html)
}
pack('', 'PowderRush.html')
pack('isles/', 'WovenTides.html')
pack('vow/', 'VowOfCinders.html')
