import { createRequire } from 'node:module'
import { mkdirSync, rmSync, symlinkSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)
const typescript6Dir = dirname(require.resolve('@typescript/typescript6/package.json'))

const packages = [
  'typescript-eslint',
  '@typescript-eslint/typescript-estree',
  '@typescript-eslint/parser',
  '@typescript-eslint/eslint-plugin',
  '@typescript-eslint/utils',
  '@typescript-eslint/type-utils',
  'ts-api-utils',
]

for (const packageName of packages) {
  const packageRoot = join(rootDir, 'node_modules', packageName)
  const destinationDir = join(packageRoot, 'node_modules')
  const destination = join(destinationDir, 'typescript')

  mkdirSync(destinationDir, { recursive: true })
  rmSync(destination, { recursive: true, force: true })
  symlinkSync(typescript6Dir, destination, 'dir')
}

rmSync(join(rootDir, 'node_modules/ts-api-utils/lib/node_modules'), {
  recursive: true,
  force: true,
})

const tscBin = join(rootDir, 'node_modules/.bin/tsc')
rmSync(tscBin, { force: true })
symlinkSync('../typescript/bin/tsc', tscBin)
