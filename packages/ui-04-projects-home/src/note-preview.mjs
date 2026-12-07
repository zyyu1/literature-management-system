export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
export function safeNoteUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? url.href : null;
  } catch { return null; }
}
const tick = String.fromCharCode(96);
function inline(text) {
  let out = '';
  const token = /(\$\$[\s\S]*?\$\$|\$[^$\n]+\$|`[^`]+`|\[([^\]]*)\]\(([^)\s]*)\)|\*\*([^*]+)\*\*|\*([^*]+)\*)/g;
  let cursor = 0;
  for (const match of text.matchAll(token)) {
    out += escapeHtml(text.slice(cursor, match.index));
    const value = match[0];
    if (value.startsWith('$')) out += '<code class="math-source">' + escapeHtml(value) + '</code>';
    else if (value.startsWith(tick)) out += '<code>' + escapeHtml(value.slice(1,-1)) + '</code>';
    else if (match[2] !== undefined) {
      const url = safeNoteUrl(match[3]);
      out += url ? '<a href="' + escapeHtml(url) + '" rel="noopener noreferrer">' + escapeHtml(match[2]) + '</a>' : escapeHtml(value);
    } else if (match[4] !== undefined) out += '<strong>' + escapeHtml(match[4]) + '</strong>';
    else out += '<em>' + escapeHtml(match[5]) + '</em>';
    cursor = match.index + value.length;
  }
  return out + escapeHtml(text.slice(cursor));
}
export function renderNote(source) {
  const lines = String(source).split(/\r?\n/);
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i++];
    if (line.startsWith(tick.repeat(3))) {
      const code = [];
      while (i < lines.length && !lines[i].startsWith(tick.repeat(3))) code.push(lines[i++]);
      if (i < lines.length) i++;
      blocks.push('<pre><code>' + escapeHtml(code.join('\n')) + '</code></pre>');
    } else if (line.trim() === '$$') {
      const math = [line];
      while (i < lines.length) { const next = lines[i++]; math.push(next); if (next.trim() === '$$') break; }
      blocks.push('<pre class="math-source">' + escapeHtml(math.join('\n')) + '</pre>');
    } else if (/^#{1,6} /.test(line)) {
      const depth = line.indexOf(' ');
      blocks.push('<h' + depth + '>' + inline(line.slice(depth+1)) + '</h' + depth + '>');
    } else if (/^> /.test(line)) blocks.push('<blockquote>' + inline(line.slice(2)) + '</blockquote>');
    else if (/^(- |\d+\. )/.test(line)) {
      const ordered = /^\d/.test(line);
      const tag = ordered ? 'ol' : 'ul';
      const rows = [line];
      const rule = ordered ? /^\d+\. / : /^- /;
      while (i < lines.length && rule.test(lines[i])) rows.push(lines[i++]);
      blocks.push('<'+tag+'>'+rows.map((row)=>'<li>'+inline(row.replace(rule,''))+'</li>').join('')+'</'+tag+'>');
    } else if (line) blocks.push('<p>' + inline(line) + '</p>');
  }
  return blocks.join('\n');
}
