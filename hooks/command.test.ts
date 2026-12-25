import { expect, test } from 'claude-code/testing'

import { isTestCommand } from './tests'
import { commandMoment, commandName, isOnlyReading } from './command'

test('the cat knows which commands only read', () => {
  const reads = [
    "grep -n 'a > b' x.log | sort -rn | head -6", 'git status --short && git log --oneline -5', 'git -C shop diff --stat main..dev -- src',
    'ls -R src/core; wc -l src/*/*.ts 2>/dev/null', "sed -n '180,222p' cart.ts", 'for f in a b; do sed -n 1,5p $f; done',
    'cd shop && cat package.json 2>&1 | head -3', 'find . -name "*.ts" | xargs grep -l cart', 'Get-ChildItem src | Select-Object -First 5',
    'DIR="C:/my shop/src"; ls "$DIR" 2>/dev/null | head -5',
  ]
  const changes = [
    'npm install zod', "sed -i 's/a/b/' cart.ts", 'echo hi > a.txt', 'git push', 'git status && git commit -m x', 'rm -rf dist',
    'find . -name "*.log" -delete', 'docker compose down -v', 'ls && node migrate.js', 'Remove-Item dist', '',
  ]
  expect(reads.filter(c => !isOnlyReading(c))).toEqual([])
  expect(changes.filter(isOnlyReading)).toEqual([])
})

test('a command gets a short name you can understand', () => {
  const names: Record<string, string> = {
    'npm install zod': '"npm install zod"',
    'cd "C:/Users/me/my shop" && npm run build 2>&1 | tail -5': '"npm run build"',
    'DIR="C:/Users/me/AppData/Local/Temp/x"; node "$DIR/run.js" > "$DIR/out.txt" 2>&1': '"node run.js"',
    'npm install -D @types/node': '"npm install -D @types/node"',
    'git -C shop checkout -b new-cart': '"git checkout -b new-cart"',
    'curl -s http://localhost:3000/api/carts -H "Accept: text/html"': '"curl -s localhost:3000"',
    'docker compose -f docker/dev.yml down -v': '"docker compose -f dev.yml down -v"',
    "cat > src/cart.ts <<'EOF'\nit's new\nEOF": 'cart.ts',
    'echo "a b" >> notes.txt': 'notes.txt',
    "sed -i 's/a/b/' src/cart.ts": 'cart.ts',
    'for f in src/*.ts; do sed -i "s/a/b/" "$f"; done': 'some files',
    "python3 - <<'PY'\nprint(1)\nPY": 'a python script',
    'node -e "console.log(1 + 2)"': 'a node script',
    '$env:MODE = "dev"; npx tsx scripts/seed.ts': '"npx tsx seed.ts"',
    'sudo rm -rf /var/www/old': '"rm -rf old"',
    '': 'a command',
  }
  const wrong = Object.entries(names).filter(([command, name]) => commandName(command) !== name)
  expect(wrong.map(([command, name]) => `${command} -> ${commandName(command)}, not ${name}`)).toEqual([])
  // The joke about deleting names the part that deletes.
  expect(commandName('npm run build && rm -rf old', 'remove')).toBe('"rm -rf old"')
})

test('only commands that matter get a joke', () => {
  expect(isTestCommand('node --test login.test.ts')).toBe(true)
  expect(isTestCommand('node server.js')).toBe(false)
  expect(commandMoment('git add . && git commit -m "x" && git push', false)).toBe('push')
  expect(commandMoment('git -C shop push', true)).toBe('pushFriday')
  expect(commandMoment('git commit -m "rm old code"', false)).toBe('commit')
  expect(commandMoment('npm install -D left-pad', false)).toBe('install')
  expect(commandMoment('cd build && rm -rf dist', false)).toBe('remove')
  expect(commandMoment('Remove-Item dist -Recurse', false)).toBe('remove') // Windows
  const quiet = [
    'ls src 2>/dev/null | head -5', 'cd "C:/my shop"', 'npm run format', 'npm install', 'npm install 2>&1 | tail -3', 'npm ci && npm run build',
    'pip install -r requirements.txt', 'rm -f /tmp/claude/try.ts', 'rm "C:\\Users\\me\\AppData\\Local\\Temp\\try.ts"', 'echo "git push"',
  ]
  expect(quiet.filter(command => commandMoment(command, false))).toEqual([])
})
