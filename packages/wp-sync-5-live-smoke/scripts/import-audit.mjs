import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const NETWORK = /^(?:node:)?(?:http|https|http2|net|dns|tls|child_process)(?:\/.*)?$/;

function modules(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? modules(path) : /\.(?:c|m)?js$/.test(entry.name) ? [path] : [];
  });
}

export function checkImports(root) {
  const src = join(root, 'src');
  return modules(src).flatMap((file) => {
    const result = [];
    const input = readFileSync(file, 'utf8');
    const path = relative(root, file);
    for (const [, name] of input.matchAll(/\b(?:from\s*|import\s*(?:\(\s*)?|require\s*\(\s*)['"]([^'"]+)['"]/g)) {
      if (NETWORK.test(name)) result.push(path + ': ' + name);
    }
    if (/\b(?:require|import)\s*\(/.test(input)) result.push(path + ': dynamic module loading');
    return result;
  });
}
