import { readFileSync } from 'node:fs';

export function countLeaks(text, user, secret) {
  if (!user || !secret) throw new TypeError('Leak scan requires both credentials');
  const raw = [user, secret];
  const encoded = raw.map(encodeURIComponent);
  const base64 = [...raw, user + ':' + secret].map((value) => Buffer.from(value).toString('base64'));
  function count(values) {
    let found = 0;
    for (const value of new Set(values)) {
      for (let offset = text.indexOf(value); offset !== -1; offset = text.indexOf(value, offset + value.length)) found += 1;
    }
    return found;
  }
  return { raw: count(raw), urlEncoded: count(encoded), base64: count(base64) };
}

if (process.argv[1]?.endsWith('/scan-smoke-output.mjs')) {
  try {
    const [user, secret, end] = readFileSync(0, 'utf8').split('\0');
    if (end !== '' || process.argv.length < 3) throw new Error('Invalid scan input');
    const files = process.argv.slice(2).map((path) => readFileSync(path, 'utf8'));
    const counts = countLeaks(files.join('\n'), user, secret);
    console.log(JSON.stringify(counts));
    process.exitCode = Object.values(counts).some(Boolean) ? 2 : 0;
  } catch {
    console.log('{"scanFailed":1}');
    process.exitCode = 1;
  }
}
