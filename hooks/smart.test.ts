import { expect, test } from 'claude-code/testing'

import { ownWords, savedWork } from './recap'
import { isScratch, smartLine } from './smart'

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
