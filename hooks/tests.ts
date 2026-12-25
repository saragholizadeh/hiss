// Test runs: is this command a test run, and did the tests pass?

// Does this shell command run tests? (npm test, pytest, vitest, go test, ...)
const TEST_COMMAND =
  /\b(npm|pnpm|yarn|bun)\s+(run\s+)?test\b|\bnode\s+(\S+\s+)*--test\b|\b(jest|vitest|mocha|pytest|phpunit|rspec)\b|\b(go|cargo|dotnet|mix|deno)\s+test\b|\bpython3?\s+-m\s+(pytest|unittest)\b/i

export const isTestCommand = (command: string) => TEST_COMMAND.test(command)

// How a failing and a passing run look in the output of common test tools.
const FAIL_TEXT = /\b[1-9]\d* (fail(ed|ing|ures?)?|errors?)\b|\bfail(ures|ed)?[ :=]+[1-9]|\bFAIL(ED|URES)?\b|^not ok /m
const PASS_TEXT = /\b[1-9]\d* pass(ed|ing)?\b|\bpass(ed)? [1-9]|^ok\s|\bOK\b|test result: ok/m
const NOT_RUN_TEXT = /command not found|not recognized as|no such file or directory|missing script/i

// Did the tests pass? undefined = we can't tell, and then the cat must not guess.
// The output is checked first: in "npm test | tail" the "| tail" hides that the tests failed.
export function testResult(command: string, isOk: boolean, output: string): 'pass' | 'fail' | undefined {
  if (FAIL_TEXT.test(output)) return 'fail'
  if (PASS_TEXT.test(output)) return 'pass'
  if (NOT_RUN_TEXT.test(output)) return undefined
  if (!isOk) return 'fail'
  return /[|;]/.test(command) ? undefined : 'pass'
}
