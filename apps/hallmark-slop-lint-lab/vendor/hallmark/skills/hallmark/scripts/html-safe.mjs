/** Local CodeQL-oriented HTML helpers (cool-tech vendor patch). */

export const escRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function repeatUntilStable(src, transform) {
  let prev;
  let cur = src;
  do {
    prev = cur;
    cur = transform(cur);
  } while (cur !== prev);
  return cur;
}

function isTagNameBoundary(src, index) {
  return index >= src.length || !/[a-zA-Z0-9_]/.test(src[index]);
}

function readOpenScriptOrStyle(src, pos) {
  if (src[pos] !== '<') return null;
  const lower = src.slice(pos + 1).toLowerCase();
  let tag = null;
  if (lower.startsWith('script') && isTagNameBoundary(src, pos + 1 + 6)) tag = 'script';
  else if (lower.startsWith('style') && isTagNameBoundary(src, pos + 1 + 5)) tag = 'style';
  else return null;

  let i = pos + 1 + tag.length;
  while (i < src.length && src[i] !== '>') i++;
  if (i >= src.length) return null;
  return { tag, openEnd: i + 1 };
}

function findCloseTagEnd(src, from, tag) {
  const needle = `</${tag}`;
  for (let pos = from; pos < src.length; pos++) {
    if (src[pos] !== '<' || src[pos + 1] !== '/') continue;
    let i = pos + 2;
    for (let k = 0; k < tag.length; k++) {
      if (i >= src.length) break;
      if (src[i].toLowerCase() !== tag[k]) break;
      i++;
    }
    if (i - pos - 2 !== tag.length) continue;
    if (!isTagNameBoundary(src, i)) continue;
    while (i < src.length && src[i] !== '>') i++;
    if (i >= src.length) continue;
    return { start: pos, end: i + 1 };
  }
  return null;
}

function tryHtmlComment(src, pos) {
  if (!src.startsWith('<!--', pos)) return null;
  for (let i = pos + 4; i < src.length; i++) {
    if (src[i] === '-' && src[i + 1] === '-') {
      if (src[i + 2] === '>') return i + 3;
      if (src[i + 2] === '!' && src[i + 3] === '>') return i + 4;
    }
  }
  return null;
}

function scanRemove(src, shouldRemoveAt) {
  let out = '';
  let i = 0;
  while (i < src.length) {
    const removed = shouldRemoveAt(src, i);
    if (removed != null) {
      i = removed;
      continue;
    }
    out += src[i++];
  }
  return out;
}

function removeHtmlCommentsOnce(html) {
  return scanRemove(html, (src, pos) => {
    const end = tryHtmlComment(src, pos);
    return end;
  });
}

function removeScriptStyleBlockOnce(html, tags) {
  return scanRemove(html, (src, pos) => {
    const open = readOpenScriptOrStyle(src, pos);
    if (!open || !tags.has(open.tag)) return null;
    const close = findCloseTagEnd(src, open.openEnd, open.tag);
    if (!close) return null;
    return close.end;
  });
}

function removeAnyTagOnce(html) {
  return scanRemove(html, (src, pos) => {
    if (src[pos] !== '<') return null;
    let j = pos + 1;
    while (j < src.length && src[j] !== '>') j++;
    if (j >= src.length) return null;
    return j + 1;
  });
}

function maskAt(html, shouldMaskAt) {
  let out = '';
  let i = 0;
  while (i < html.length) {
    const masked = shouldMaskAt(html, i);
    if (masked != null) {
      out += masked.text;
      i = masked.end;
      continue;
    }
    out += html[i++];
  }
  return out;
}

export function stripHtmlComments(html) {
  return repeatUntilStable(html, removeHtmlCommentsOnce);
}

export function stripScriptStyleBlocks(html) {
  return repeatUntilStable(html, (s) => removeScriptStyleBlockOnce(s, new Set(['script', 'style'])));
}

export function stripScriptBlocks(html) {
  return repeatUntilStable(html, (s) => removeScriptStyleBlockOnce(s, new Set(['script'])));
}

export function stripHtmlTags(html) {
  let cur = stripScriptStyleBlocks(stripHtmlComments(html));
  return repeatUntilStable(cur, removeAnyTagOnce);
}

export function maskHtmlComments(src, pad) {
  return repeatUntilStable(src, (s) =>
    maskAt(s, (text, pos) => {
      const end = tryHtmlComment(text, pos);
      if (end == null) return null;
      const raw = text.slice(pos, end);
      return { text: pad(raw), end };
    }),
  );
}

export function maskScriptStylePaired(src, pad) {
  return repeatUntilStable(src, (s) =>
    maskAt(s, (text, pos) => {
      const open = readOpenScriptOrStyle(text, pos);
      if (!open) return null;
      const close = findCloseTagEnd(text, open.openEnd, open.tag);
      if (!close) return null;
      const body = text.slice(open.openEnd, close.start);
      const openPart = text.slice(pos, open.openEnd);
      const closePart = text.slice(close.start, close.end);
      return { text: openPart + pad(body) + closePart, end: close.end };
    }),
  );
}

export function maskScriptStyleBlocks(src, pad) {
  return repeatUntilStable(src, (s) =>
    maskAt(s, (text, pos) => {
      const open = readOpenScriptOrStyle(text, pos);
      if (!open) return null;
      const close = findCloseTagEnd(text, open.openEnd, open.tag);
      if (!close) return null;
      const raw = text.slice(pos, close.end);
      return { text: pad(raw), end: close.end };
    }),
  );
}

export function extractInlineScriptBodies(src) {
  let scripts = '';
  let i = 0;
  while (i < src.length) {
    const open = readOpenScriptOrStyle(src, i);
    if (!open || open.tag !== 'script') {
      i++;
      continue;
    }
    const close = findCloseTagEnd(src, open.openEnd, 'script');
    if (!close) {
      i++;
      continue;
    }
    scripts += src.slice(open.openEnd, close.start) + '\n';
    i = close.end;
  }
  return scripts;
}

export function decodeHtmlEntities(text) {
  const s = text
    .replace(/&quot;|&#0?34;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&hellip;|&#8230;/gi, '\u2026')
    .replace(/&mdash;|&#8212;|&#x2014;/gi, '\u2014')
    .replace(/&ndash;|&#8211;|&#x2013;/gi, '\u2013')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;|&#160;/g, ' ');
  return s.replace(/&amp;/gi, '&');
}

export function decodeHtmlEntitiesPlain(html) {
  const s = html
    .replace(/&middot;|&#0?183;|&#x0?b7;/gi, '·')
    .replace(/&bull;|&#8226;|&#x2022;/gi, '•')
    .replace(/&mdash;|&#8212;|&#x2014;/gi, '\u2014')
    .replace(/&ndash;|&#8211;|&#x2013;/gi, '\u2013')
    .replace(/&rarr;|&#8594;|&#x2192;|&xrarr;|&#10230;/gi, '\u2192')
    .replace(/&raquo;|&#187;|&#xbb;/gi, '\u00bb')
    .replace(/&rsaquo;|&#8250;|&#x203a;/gi, '\u203a')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&rsquo;|&lsquo;|&#8217;|&#8216;|&#x2019;|&#x2018;/gi, '\u2019')
    .replace(/&rdquo;|&ldquo;|&#8220;|&#8221;/gi, '"')
    .replace(/&#\d+;|&[a-z]+;/gi, ' ');
  return s.replace(/&amp;/gi, '&');
}

export function sanitizeMdHtmlSample(html) {
  return stripHtmlTags(stripScriptStyleBlocks(stripHtmlComments(html)));
}

/** Gate 63 refcheck: unicode arrows or ASCII `->` (matches legacy `-->` via substring). */
export function hasArrowInSampleCopy(text) {
  return /[←→↗↘↩]/.test(text) || text.includes('->');
}