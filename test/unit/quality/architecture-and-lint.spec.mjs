import { strict as assert } from 'node:assert';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

const root = process.cwd();
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const bin = (name) =>
  join(root, 'node_modules', '.bin', process.platform === 'win32' ? `${name}.cmd` : name);
const eslint = process.execPath;
const eslintCli = join(root, 'node_modules', 'eslint', 'bin', 'eslint.js');
const depcruise = bin('depcruise');
const prettier = bin('prettier');
const tsc = bin('tsc');

function run(command, args, cwd = root) {
  return spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    shell: command === npm || (process.platform === 'win32' && command.endsWith('.cmd')),
  });
}

function assertSpawned(result) {
  assert.equal(result.error, undefined, `command failed to spawn: ${result.error?.message}`);
  assert.equal(typeof result.status, 'number', 'command did not return an exit status');
}

async function withTempDirectory(callback) {
  const directory = await mkdtemp(join(tmpdir(), 'jobai-quality-'));
  try {
    return await callback(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

test('repository quality gates pass on the current source tree', () => {
  for (const script of ['format:check', 'typecheck', 'lint', 'arch:check']) {
    const result = run(npm, ['run', script]);
    assert.equal(result.status, 0, `${script} failed:\n${result.stdout}\n${result.stderr}`);
  }
});

test('malformed TypeScript fails typecheck', async () => {
  await withTempDirectory(async (directory) => {
    const file = join(directory, 'malformed.ts');
    await writeFile(file, 'const answer: string = 42;\n', 'utf8');
    const result = run(tsc, ['--noEmit', '--skipLibCheck', file]);
    assertSpawned(result);
    assert.notEqual(result.status, 0);
  });
});

test('a circular fixture fails dependency-cruiser', async () => {
  await withTempDirectory(async (directory) => {
    await writeFile(join(directory, 'a.ts'), "import './b';\n", 'utf8');
    await writeFile(join(directory, 'b.ts'), "import './a';\n", 'utf8');
    const result = run(depcruise, [directory, '--config', join(root, '.dependency-cruiser.cjs')]);
    assertSpawned(result);
    assert.notEqual(result.status, 0, `${result.stdout}\n${result.stderr}`);
  });
});

test('architecture boundaries reject app-to-app and library-to-app imports', async () => {
  const apiFixture = join(root, 'apps', 'api', 'quality-fixture');
  const workerFixture = join(root, 'apps', 'worker', 'quality-fixture');
  const commonFixture = join(root, 'libs', 'common', 'quality-fixture');
  try {
    await Promise.all([
      mkdir(apiFixture, { recursive: true }),
      mkdir(workerFixture, { recursive: true }),
      mkdir(commonFixture, { recursive: true }),
    ]);
    await writeFile(join(workerFixture, 'target.ts'), 'export const workerValue = 1;\n', 'utf8');
    await writeFile(
      join(apiFixture, 'app-to-app.ts'),
      "import { workerValue } from '../../worker/quality-fixture/target';\nconsole.log(workerValue);\n",
      'utf8',
    );
    const appViolation = run(depcruise, [
      'apps/api/quality-fixture',
      'apps/worker/quality-fixture',
      '--config',
      '.dependency-cruiser.cjs',
    ]);
    assertSpawned(appViolation);
    assert.notEqual(appViolation.status, 0, `${appViolation.stdout}\n${appViolation.stderr}`);

    await writeFile(
      join(commonFixture, 'lib-to-app.ts'),
      "import { appValue } from '../../../apps/api/quality-fixture/app-target';\nconsole.log(appValue);\n",
      'utf8',
    );
    await writeFile(join(apiFixture, 'app-target.ts'), 'export const appValue = 1;\n', 'utf8');
    const libraryViolation = run(depcruise, [
      'libs/common/quality-fixture',
      'apps/api/quality-fixture',
      '--config',
      '.dependency-cruiser.cjs',
    ]);
    assertSpawned(libraryViolation);
    assert.notEqual(
      libraryViolation.status,
      0,
      `${libraryViolation.stdout}\n${libraryViolation.stderr}`,
    );
  } finally {
    await Promise.all([
      rm(apiFixture, { recursive: true, force: true }),
      rm(workerFixture, { recursive: true, force: true }),
      rm(commonFixture, { recursive: true, force: true }),
    ]);
  }
});

test('AST ownership rule rejects runtime contracts and permits feature contracts', async () => {
  const fixtureRoot = join(root, 'apps', 'api', 'quality-fixture');
  try {
    await mkdir(fixtureRoot, { recursive: true });
    await writeFile(
      join(fixtureRoot, 'bad.service.ts'),
      'export interface BadContract { value: string }\nexport class BadService {}\n',
      'utf8',
    );
    const rejected = run(eslint, [eslintCli, fixtureRoot]);
    assertSpawned(rejected);
    assert.notEqual(rejected.status, 0, `${rejected.stdout}\n${rejected.stderr}`);

    await rm(join(fixtureRoot, 'bad.service.ts'), { force: true });
    await writeFile(
      join(fixtureRoot, 'good.types.ts'),
      'export interface GoodContract { value: string }\n',
      'utf8',
    );
    const accepted = run(eslint, [eslintCli, fixtureRoot]);
    assertSpawned(accepted);
    assert.equal(accepted.status, 0, `${accepted.stdout}\n${accepted.stderr}`);
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});

test('format check is non-mutating and rejects a formatting violation', async () => {
  await withTempDirectory(async (directory) => {
    const file = join(directory, 'bad.js');
    const source = 'const value={answer:42}\n';
    await writeFile(file, source, 'utf8');
    const result = run(prettier, ['--check', file]);
    assertSpawned(result);
    assert.notEqual(result.status, 0);
    assert.equal(await readFile(file, 'utf8'), source);
  });
});

test('generated paths are excluded from repository checks', async () => {
  const generated = join(root, 'dist', '.quality-generated.js');
  try {
    await mkdir(join(root, 'dist'), { recursive: true });
    await writeFile(generated, 'const value={answer:42}\n', 'utf8');
    const result = run(npm, ['run', 'format:check']);
    assertSpawned(result);
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  } finally {
    await rm(generated, { force: true });
  }
});

test('build:all propagates a failing app build', async () => {
  await withTempDirectory(async (directory) => {
    await writeFile(
      join(directory, 'package.json'),
      JSON.stringify(
        {
          scripts: {
            'build:api': 'node -e "process.exit(0)"',
            'build:gateway': 'node -e "process.exit(1)"',
            'build:worker': 'node -e "process.exit(0)"',
            'build:all': 'npm run build:api && npm run build:gateway && npm run build:worker',
          },
        },
        null,
        2,
      ),
      'utf8',
    );
    const result = run(npm, ['run', 'build:all'], directory);
    assertSpawned(result);
    assert.notEqual(result.status, 0, `${result.stdout}\n${result.stderr}`);
  });
});
