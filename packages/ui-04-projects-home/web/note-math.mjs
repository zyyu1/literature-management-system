// UI-8 D2: KaTeX glue. KaTeX itself is the vendored classic script (global `katex`); nothing is loaded from the network.
// trust:false keeps \href, \url, \htmlClass and friends inert; a formula that does not parse is shown as red source with a tooltip.
export const KATEX_OPTIONS = {throwOnError: false, trust: false, strict: 'ignore', output: 'htmlAndMathml', maxSize: 50, maxExpand: 1000};
const escapeText = (text) => String(text).replace(/[&<>"']/g, (char) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[char]));
export function createMath(katex, errorTitle = () => '公式有误') {
  if (!katex || typeof katex.renderToString !== 'function') return undefined;
  return (tex, display) => {
    const failed = () => '<span class="math-error" title="' + escapeText(errorTitle()) + '">' + escapeText(display ? '$$' + tex + '$$' : '$' + tex + '$') + '</span>';
    try {
      const html = katex.renderToString(tex, {...KATEX_OPTIONS, displayMode: display});
      return html.startsWith('<span class="katex-error"') ? failed() : html;
    } catch { return failed(); }
  };
}
// The gateway's CSP has no style-src 'unsafe-inline', so `style="…"` in parsed markup is dropped (and reported). KaTeX positions
// everything with inline styles. The renderer escapes all user text, so a literal ` style="` in its output is always KaTeX's own;
// it is renamed before parsing and re-applied declaration by declaration through CSSOM setProperty, which the CSP allows.
export function setRenderedHtml(target, html, doc = target.ownerDocument) {
  const template = doc.createElement('template');
  template.innerHTML = String(html).replace(/ style="([^"]*)"/g, ' data-katex-style="$1"');
  for (const element of template.content.querySelectorAll('[data-katex-style]')) {
    const css = element.getAttribute('data-katex-style');
    element.removeAttribute('data-katex-style');
    for (const declaration of css.split(';')) {
      const at = declaration.indexOf(':');
      if (at > 0) element.style.setProperty(declaration.slice(0, at).trim(), declaration.slice(at + 1).trim());
    }
  }
  target.replaceChildren(template.content);
}
