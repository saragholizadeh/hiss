import { expect, test } from 'claude-code/testing'

import { isYourCode, parseRoasts, roastPrompt, seenCode, worstPart } from './roast'

const CODE = 'export const price = 1\n'.repeat(30)

test('the cat only roasts code from your project', () => {
  const yours = ['/shop/src/cart.ts', 'src/cart.ts', '/shop/api/Cart.php']
  const others = ['/shop/node_modules/zod/index.js', 'vendor/x/y.php', '/other/cart.ts', '/shop/README.md', '/shop/.env', 'app.min.js', '.ts']
  expect(yours.filter(path => !isYourCode(path, '/shop'))).toEqual([])
  expect(others.filter(path => isYourCode(path, '/shop'))).toEqual([])
  // One Windows folder, three ways to write it.
  for (const path of ['C:\\shop\\cart.ts', 'c:/shop/cart.ts', '/c/shop/cart.ts']) expect(isYourCode(path, 'C:\\shop')).toBe(true)
})

test('it sees code from the Read tool and from commands that show one file', () => {
  const read = { result: { type: 'text', file: { content: CODE } } }
  expect(seenCode({ file_path: '/shop/cart.ts' }, read, '/shop')?.path).toBe('/shop/cart.ts')
  expect(seenCode({ file_path: '/shop/cart.ts' }, { ...read, isError: true }, '/shop')).toBe(null)
  expect(seenCode({ file_path: '/shop/cart.ts' }, { result: { file: { content: 'tiny' } } }, '/shop')).toBe(null)

  const show = (command: string) => seenCode({ command }, { text: CODE }, '/shop')?.path
  expect(show('cd /shop && cat src/cart.ts | head -50')).toBe('src/cart.ts')
  expect(show("sed -n '1,50p' \"/shop/my code/cart.ts\"")).toBe('/shop/my code/cart.ts')
  expect(show('Get-Content src/cart.ts')).toBe('src/cart.ts')
  // Search results, two files at once, or a change: the cat can't be sure what it sees.
  for (const command of ['grep -rn price src --include=*.ts', 'cat a.ts b.ts', 'cat a.ts > b.ts', 'npm run build']) expect(show(command)).toBe(undefined)
})

test('it looks at the worst part of a long file', () => {
  const calm = 'const a = 1\n'.repeat(120)
  expect(worstPart(`${calm}// TODO: remove this hack before 2019\n${calm}`)).toContain('before 2019')
  expect(worstPart(calm).length <= 2500).toBe(true)
})

test('only complete new roasts are kept', () => {
  const reply = '1. A TODO from 2018. It has seen three CEOs.\n- The comment says "do not touch." Nobody did.\n\n'
    + 'The key is 1234. Even the hackers feel sorry.\n' // copied from the prompt
    + 'The parameters are called u and x.\nI stop here, because two roasts are enough.\n' // no joke in it
    + 'This one never ends. The AI stopped in the'
  expect(parseRoasts(reply)).toEqual(['A TODO from 2018. It has seen three CEOs.', 'The comment says "do not touch." Nobody did.'])
  expect(parseRoasts('SKIP')).toEqual([])
  expect(parseRoasts('This file is clean. I am bored.\nSKIP')).toEqual([])
  expect(roastPrompt('sassy', 3, ['9 ifs.'])).toContain('- 9 ifs.')
})
