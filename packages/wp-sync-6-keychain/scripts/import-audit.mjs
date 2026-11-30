import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const NETWORK = /^(?:node:)?(?:http|https|http2|net|dns|tls|dgram)(?:\/.*)?$/;

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? files(path) : /\.(?:c|m)?js$/.test(entry.name) ? [path] : [];
  });
}

export function checkImports(root) {
  const violations = [];
  for (const file of files(root)) {
    const path = relative(root, file).replaceAll('\\', '/');
    const input = readFileSync(file, 'utf8');
    for (const [, name] of input.matchAll(/\b(?:from\s*|import\s*(?:\(\s*)?|require\s*\(\s*)['"]([^'"]+)['"]/g)) {
      if (NETWORK.test(name) || (/^(?:node:)?child_process$/.test(name) &&
          path !== 'src/windows-credential-backend.mjs' && !path.startsWith('support/'))) {
        violations.push(path + ': ' + name);
      }
    }
    if (/\b(?:require|import)\s*\(/.test(input)) violations.push(path + ': dynamic module loading');
  }
  return violations;
}
