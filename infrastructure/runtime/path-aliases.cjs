const Module = require('node:module');
const path = require('node:path');

const applicationRoot = path.resolve(path.dirname(process.argv[1]), '../..');
const originalResolveFilename = Module._resolveFilename;

Module._resolveFilename = function resolveFilename(request, parent, ...rest) {
  const match = /^@app\/([^/]+)(\/.*)?$/u.exec(request);
  if (match) {
    const target = path.join(applicationRoot, 'libs', match[1], (match[2] || '/index').slice(1));
    return originalResolveFilename.call(this, target, parent, ...rest);
  }
  const runtimeRequest = request.endsWith('.ts') ? `${request.slice(0, -3)}.js` : request;
  return originalResolveFilename.call(this, runtimeRequest, parent, ...rest);
};
