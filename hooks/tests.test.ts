import { expect, test } from 'claude-code/testing'

import { testResult } from './tests'

test('the cat knows if tests passed, and says nothing when it is not sure', () => {
  // [command, did the command work, output, answer]
  const cases: [string, boolean, string, 'pass' | 'fail' | undefined][] = [
    ['npm test', true, '', 'pass'],
    ['npm test', false, '', 'fail'],
    ['npx vitest run | tail -5', true, 'Tests  1 failed | 4 passed (5)', 'fail'], // the pipe hides the failure
    ['npx vitest run | tail -5', true, 'Tests  5 passed (5)', 'pass'],
    ['bun test; echo done', true, ' 27 pass\n 0 fail', 'pass'],
    ['node --test a.ts', false, '# pass 2\n# fail 1', 'fail'],
    ['node --test a.ts', true, '# pass 3\n# fail 0', 'pass'],
    ['cargo test', true, 'test result: ok. 3 passed; 0 failed', 'pass'],
    ['go test ./... | tail', true, 'ok  \tshop/cart\t0.01s', 'pass'],
    ['python -m unittest', false, 'FAILED (failures=2)', 'fail'],
    ['bun test 2>&1 | tail', true, 'bash: bun: command not found', undefined],
    ['npm test', false, 'npm error Missing script: "test"', undefined],
    ['npm test || true', true, 'something strange', undefined],
  ]
  for (const [command, isOk, output, answer] of cases) {
    const got = testResult(command, isOk, output)
    if (got !== answer) throw new Error(`${command} -> ${output}: got ${got}, want ${answer}`)
  }
  expect(cases.length).toBe(13)
})
