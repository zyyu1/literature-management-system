import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

function modules(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? modules(path) : entry.name.endsWith('.mjs') ? [path] : [];
  });
}

export function checkImports(root) {
  const violations = [];
  for (const file of modules(root)) {
    const path = relative(root, file);
    const input = readFileSync(file, 'utf8');
    for (const [, name] of input.matchAll(/\b(?:from\s*|import\s*(?:\(\s*)?|require\s*\(\s*)['"]([^'"]+)['"]/g)) {
      if (/^(?:node:)?http$/.test(name) && path !== 'src/server.mjs' && !path.startsWith('support/')) violations.push(path + ': ' + name);
      if (path.startsWith('src/') && /^(?:node:)?(?:net|dns|tls|http2|https|child_process)(?:\/.*)?$/.test(name)) {
        violations.push(path + ': ' + name);
      }
    }
    if (path.startsWith('src/') && /\b(?:require|import)\s*\(/.test(input)) violations.push(path + ': dynamic module loading');
  }
  return violations;
}
