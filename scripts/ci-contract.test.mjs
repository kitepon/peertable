import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { resolveMacosTests } from './run-product-ci.mjs'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const caller = readFileSync(path.join(root, '.github/workflows/ci.yml'), 'utf8')
const reusable = readFileSync(path.join(root, '.github/workflows/product-full-ci.yml'), 'utf8')
const manifest = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))
const productRunner = readFileSync(path.join(root, 'scripts/run-product-ci.mjs'), 'utf8')

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name)
    return entry.isDirectory() ? walk(file) : [file]
  })
}

test('親配送の故障試験と全entryのsyntax検査を3OS製品CIへ登録する', () => {
  for (const file of ['skill/scripts/parent-delivery.test.mjs', 'skill/scripts/parent-process.test.mjs', 'skill/scripts/parent-platform-unlinked-executable.test.mjs', 'room/parent-client.test.mjs', 'experiments/delivery-receipt-repro.mjs', 'experiments/http-utf8-body-repro.mjs']) assert.ok(productRunner.includes(file))
  assert.match(productRunner, /scriptsWithExtension\(path\.join\(root, directory\), '\.mjs'\)/u)
  for (const directory of ['room', 'skill/scripts', 'scripts']) for (const file of walk(path.join(root, directory)).filter(file => file.endsWith('.mjs'))) {
    const source = readFileSync(file, 'utf8')
    if (source.includes('#!')) assert.ok(source.startsWith('#!') || !/^#!/mu.test(source), `${file}のshebangが先頭ではありません`)
  }
})

test('親配送はAitermと同じ方式（aiterm-steer-delivery）を使い、旧方式の受入manifestを公開gateにしない', () => {
  const prepublish = readFileSync(path.join(root, 'scripts/prepublish.mjs'), 'utf8')
  assert.doesNotMatch(prepublish, /parent-delivery-acceptance/u)
  assert.equal(manifest.scripts['verify:parent-delivery'], undefined)
  assert.match(manifest.dependencies['aiterm-steer-delivery'] ?? '', /^\^?\d+\.\d+\.\d+$/u)
})

test('CI実行本体とMarkdown検査を製品repoが所有する', () => {
  assert.match(caller, /uses:\s+\.\/\.github\/workflows\/product-full-ci\.yml/u)
  assert.match(caller, /documentation-command:\s*>-[\s\S]*npm ci --ignore-scripts --no-audit --no-fund && npm run test:docs/u)
  assert.doesNotMatch(caller + reusable, /uses:\s+kitepon\/dotagents\//u)
  assert.match(reusable, /documentation-command:[\s\S]*required:\s+true/u)
  assert.doesNotMatch(reusable, /documentation-command:[\s\S]{0,180}default:\s*["']{2}/u)
  assert.match(reusable, /DOCUMENTATION_COMMAND:\s*\$\{\{ inputs\.documentation-command \}\}/u)
  assert.match(reusable, /if: steps\.changes\.outputs\.product_change == 'false'\n\s+shell: bash\n\s+run: \$\{\{ inputs\.documentation-command \}\}/u)
})

test('Markdown parserはCI用devDependencyだけに置く', () => {
  for (const dependency of ['parse-srcset', 'parse5', 'remark-gfm', 'remark-parse', 'unified']) {
    assert.equal(manifest.dependencies?.[dependency], undefined)
    assert.ok(manifest.devDependencies?.[dependency])
  }
})

test('外部actionは40桁commit SHAへ固定する', () => {
  const refs = [...(caller + reusable).matchAll(/^\s*-?\s*uses:\s*([^\s#]+)/gmu)]
    .map(match => match[1])
    .filter(ref => !ref.startsWith('./'))
  assert.ok(refs.length > 0)
  for (const ref of refs) assert.match(ref, /@[0-9a-f]{40}$/u)
})

test('Windows native CIとruntimeはPowerShell 7だけを使う', () => {
  assert.doesNotMatch(reusable, /Git\\bin\\bash|shell:\s*(?:powershell|cmd)/iu)
  assert.ok((reusable.match(/shell:\s+pwsh/gu) ?? []).length >= 3)

  const runtime = walk(path.join(root, 'skill/scripts'))
    .filter(file => /\.(?:mjs|sh)$/u.test(file))
    .map(file => readFileSync(file, 'utf8'))
    .join('\n')
  assert.doesNotMatch(runtime, /['"](?:powershell|cmd)\.exe['"]|process\.env\.ComSpec/iu)
  assert.match(runtime, /pwsh\.exe/u)
})

test('.testgate-mac.jsonを正本にしてmacos-nativeだけを絞り、Linux/Windowsとoverride全件を保つ', () => {
  const macManifest = JSON.parse(readFileSync(path.join(root, '.testgate-mac.json'), 'utf8'))
  assert.equal(macManifest.version, 1)
  assert.equal(macManifest.mode, 'narrowed')
  assert.ok(Array.isArray(macManifest.tests) && macManifest.tests.length > 0)
  for (const rel of macManifest.tests) {
    assert.ok(existsSync(path.join(root, rel)), `${rel}が存在しません`)
  }
  assert.deepEqual(resolveMacosTests('darwin', {}), macManifest.tests)
  assert.deepEqual(
    resolveMacosTests('darwin', { PRODUCT_CI_MAC_SCOPE_JSON: JSON.stringify({ tests: ['skill/scripts/parent-process.test.mjs'] }) }),
    ['skill/scripts/parent-process.test.mjs'],
  )
  assert.equal(resolveMacosTests('darwin', { PRODUCT_CI_MACOS_FULL: '1' }), null)
  assert.equal(resolveMacosTests('linux', {}), null)
  assert.equal(resolveMacosTests('win32', {}), null)

  assert.match(caller, /check-mac-scope --workflows-only --gha-annotations/u)
  assert.match(reusable, /check-mac-scope --gha-annotations/u)
  const macosJob = reusable.split('\n  macos:\n')[1].split('\n  gate:\n')[0]
  assert.match(macosJob, /needs: \[classify, linux\]/u)
  assert.match(macosJob, /needs\.classify\.outputs\.mac_scope_verified == 'true'/u)
  assert.match(macosJob, /needs\.linux\.result == 'success'/u)
  const windowsJob = reusable.split('\n  windows:\n')[1].split('\n  macos:\n')[0]
  assert.match(windowsJob, /needs: classify/u)
  const gateJob = reusable.split('\n  gate:\n')[1]
  assert.match(gateJob, /needs: \[classify, linux, windows, macos\]/u)
})
