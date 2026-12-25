import { expect, test } from 'claude-code/testing'

import { ownWords, savedWork } from './recap'
import { isOnlyReading, isScratch, smartLine } from './smart'

test('the cat knows which commands only read', () => {
  const reads = [
    "grep -n 'a > b' x.log | sort -rn | head -6", 'git status --short && git log --oneline -5', 'git -C shop diff --stat main..dev -- src',
    'ls -R src/core; wc -l src/*/*.ts 2>/dev/null', "sed -n '180,222p' cart.ts", 'for f in a b; do sed -n 1,5p $f; done',
    'cd shop && cat package.json 2>&1 | head -3', 'find . -name "*.ts" | xargs grep -l cart', 'Get-ChildItem src | Select-Object -First 5',
  ]
  const changes = [
    'npm install zod', "sed -i 's/a/b/' cart.ts", 'echo hi > a.txt', 'git push', 'git status && git commit -m x', 'rm -rf dist',
    'find . -name "*.log" -delete', 'docker compose down -v', 'ls && node migrate.js', 'Remove-Item dist', '',
  ]
  expect(reads.filter(c => !isOnlyReading(c))).toEqual([])
  expect(changes.filter(isOnlyReading)).toEqual([])
})

test('an explanation is complete and useful, or the cat says nothing', () => {
  expect(smartLine('login.ts', 'The login now checks the password.')).toBe('About login.ts: The login now checks the password.')
  expect(smartLine('login.ts', 'It works now. But the second part never')).toBe('About login.ts: It works now.')
  expect(smartLine('login.ts', 'One very long sentence that never '.repeat(10))).toBe('')
  expect(smartLine('login.ts', 'SKIP')).toBe('')
})

test('your own words are found between hidden notes and pastes', () => {
  expect(ownWords('<system-reminder>\nnote\n</system-reminder>\n\nfix the footer')).toBe('fix the footer')
  expect(ownWords('<system-reminder>only a note</system-reminder>')).toBe('')
  expect(ownWords('why?\n<pasted_content id="1a">error 42</pasted_content id="1a">')).toBe('why?')
  expect(ownWords('<pasted_content id="1a">error 42</pasted_content id="1a">')).toBe('error 42')
  expect(ownWords('make <Button> bigger')).toBe('make <Button> bigger')
  // A bad place saved by an older version is dropped.
  expect(savedWork({ asked: '<system-reminder>', files: [], status: 'done', at: 1 }, 2)).toBe(null)
})

test('a temp folder is not your project, except when your project lives there', () => {
  expect(isScratch('/tmp/claude/x/scratchpad/try.py', '/home/me/shop')).toBe(true)
  expect(isScratch('/home/me/shop/src/cart.ts', '/home/me/shop')).toBe(false)
  expect(isScratch('C:\\temp\\shop\\cart.ts', 'c:/temp/shop')).toBe(false)
})
