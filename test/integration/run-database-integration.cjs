const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const { run } = require('node:test');
const { spec } = require('node:test/reporters');

const repositoryRoot = path.resolve(__dirname, '../..');

function loadRootEnv() {
  const envPath = path.join(repositoryRoot, '.env');
  if (!fs.existsSync(envPath)) return;
  for (const sourceLine of fs.readFileSync(envPath, 'utf8').split(/\r?\n/u)) {
    const line = sourceLine.trim();
    if (!line || line.startsWith('#')) continue;
    const separator = line.indexOf('=');
    if (separator <= 0) continue;
    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    )
      value = value.slice(1, -1);
    if (key && process.env[key] === undefined) process.env[key] = value;
  }
}

loadRootEnv();
const originalResolveFilename = Module._resolveFilename;

Module._resolveFilename = function resolveFilename(request, parent, ...rest) {
  const match = /^@app\/([^/]+)(\/.*)?$/u.exec(request);
  if (match) {
    const libraryPath = path.join(
      repositoryRoot,
      'dist',
      'libs',
      match[1],
      (match[2] || '/index').slice(1),
    );
    return originalResolveFilename.call(this, libraryPath, parent, ...rest);
  }
  return originalResolveFilename.call(this, request, parent, ...rest);
};

const result = run({
  files: [path.join(repositoryRoot, 'dist', 'test', 'integration', 'database.integration.spec.js')],
  isolation: 'none',
});
result.compose(spec).pipe(process.stdout);

let failed = false;
result.on('data', (event) => {
  if (event.type === 'test:fail') {
    failed = true;
    const error = event.data?.details?.error || event.data?.error;
    if (error) {
      process.stderr.write(`${error.stack || error}\n`);
    }
  }
  if (event.type === 'test:summary' && event.data?.success === false) {
    failed = true;
  }
});
result.on('end', () => {
  if (failed) {
    process.exitCode = 1;
  }
});
