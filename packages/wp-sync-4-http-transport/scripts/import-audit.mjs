import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const HTTP = /^(?:node:)?https?$/;
const RESTRICTED = /^(?:node:)?(?:net|dns|tls|child_process)(?:\/.*)?$/;
const IMPORT = /\b(?:from\s*|import\s*(?:\(\s*)?|require\s*\(\s*)['"]([^'"]+)['"]/g;

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

export function checkImports(root) {
  const violations = [];
  for (const file of walk(root).filter((path) => /\.(?:c|m)?js$/.test(path))) {
    const path = relative(root, file).replaceAll('\\', '/');
    const input = readFileSync(file, 'utf8');
    for (const match of input.matchAll(IMPORT)) {
      const name = match[1];
      if (HTTP.test(name) && path !== 'src/http-transport.mjs' && !path.startsWith('support/')) {
        violations.push(path + ': ' + name);
      }
      if (path.startsWith('src/') && RESTRICTED.test(name)) violations.push(path + ': ' + name);
    }
    if (path.startsWith('src/') && /\b(?:require|import)\s*\(/.test(input)) {
      violations.push(path + ': dynamic module loading');
    }
  }
  return violations;
}
