const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');

const repositoryRoot = path.resolve(__dirname, '../..');
const dataSourcePath = path.join(
  repositoryRoot,
  'dist',
  'libs',
  'database',
  'data-source.js',
);
const command = process.argv[2];
const allowedCommands = new Set([
  'migration:run',
  'migration:revert',
  'migration:show',
]);
const flagNames = new Set(['--fake', '--pretty', '--transaction', '--log']);

function loadRootEnv() {
  const envPath = path.join(repositoryRoot, '.env');
  if (!fs.existsSync(envPath)) {
    return;
  }

  for (const sourceLine of fs.readFileSync(envPath, 'utf8').split(/\r?\n/u)) {
    const line = sourceLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const separator = line.indexOf('=');
    if (separator <= 0) {
      continue;
    }
    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }
    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function registerCompiledAliases() {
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
      return originalResolveFilename.call(
        this,
        libraryPath,
        parent,
        ...rest,
      );
    }
    return originalResolveFilename.call(this, request, parent, ...rest);
  };
}

function forwardedArguments(argumentsList) {
  const forwarded = [];
  for (let index = 0; index < argumentsList.length; index += 1) {
    const argument = argumentsList[index];
    if (!flagNames.has(argument)) {
      throw new Error(`Unsupported TypeORM CLI argument: ${argument}`);
    }
    forwarded.push(argument);
    if (argument === '--transaction' || argument === '--log') {
      const value = argumentsList[index + 1];
      if (!value || value.startsWith('-')) {
        throw new Error(`Missing value for TypeORM CLI argument: ${argument}`);
      }
      forwarded.push(value);
      index += 1;
    }
  }
  return forwarded;
}

if (!allowedCommands.has(command)) {
  throw new Error(
    'Only migration:run, migration:revert, and migration:show are allowed',
  );
}

loadRootEnv();
registerCompiledAliases();
process.argv = [
  process.argv[0],
  process.argv[1],
  command,
  ...forwardedArguments(process.argv.slice(3)),
  '-d',
  dataSourcePath,
];
require('typeorm/cli');
