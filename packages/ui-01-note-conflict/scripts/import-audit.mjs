import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

function entries(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? entries(path) : [path];
  });
}

export function checkImports(root) {
  const failures = [];
  for (const file of entries(root)) {
    const path = relative(root, file).replaceAll('\\', '/');
    const input = readFileSync(file, 'utf8');
    // Match authored absolute URLs, excluding the explicitly permitted local listener.
    const absolute = /https?:\/\/[A-Za-z0-9][A-Za-z0-9.:-]*/g;
    for (const [url] of input.matchAll(absolute)) {
      if (!/^http:\/\/127\.0\.0\.1(?::\d+)?$/.test(url)) failures.push(path + ': external URL');
    }
    const model = path.startsWith('src/model/') || path.startsWith('src/api/');
    for (const [, name] of input.matchAll(/\b(?:from\s*|import\s*(?:\(\s*)?|require\s*\(\s*)['"]([^'"]+)['"]/g)) {
      if (/^(?:node:)?http$/.test(name) && path !== 'scripts/serve-demo.mjs') failures.push(path + ': unchecked HTTP import');
      if (model && (/^(?:node:|https?:|@)/.test(name) || /(?:^|\/)(?:ui|demo)(?:\/|$)/.test(name))) {
        failures.push(path + ': impure import');
      }
    }
    if (model && /\b(?:document\.|window\.|XMLHttpRequest\b)/.test(input)) failures.push(path + ': DOM or network primitive');
  }
  return failures;
}
