const { execFileSync } = require('node:child_process');
const { writeFileSync } = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');
const distRoot = path.join(root, 'dist-test');
execFileSync(
  process.execPath,
  [path.join(root, 'node_modules/typescript/bin/tsc'), '-p', path.join(root, 'tsconfig.test.json')],
  {
    cwd: root,
    stdio: 'inherit',
  },
);

const resolver = path.join(distRoot, 'test-resolver.cjs');
writeFileSync(
  resolver,
  `const Module = require('node:module');
const path = require('node:path');
const root = ${JSON.stringify(distRoot)};
const original = Module._resolveFilename;
Module._resolveFilename = function resolveFilename(request, parent, ...rest) {
  const match = /^@app\\/([^/]+)(\\/.*)?$/u.exec(request);
  if (match) {
    const target = path.join(root, 'libs', match[1], (match[2] || '/index').slice(1));
    return target.endsWith('.js') ? target : target + '.js';
  }
  return original.call(this, request, parent, ...rest);
};
`,
  'utf8',
);

execFileSync(
  process.execPath,
  [
    '--require',
    resolver,
    '--test',
    path.join(distRoot, 'libs/database/database.spec.js'),
    path.join(distRoot, 'libs/config/env.schema.spec.js'),
    path.join(distRoot, 'libs/config/probes/dependency-probe.service.spec.js'),
    path.join(distRoot, 'apps/api/controllers/health.controller.spec.js'),
  ],
  {
    cwd: root,
    stdio: 'inherit',
  },
);
