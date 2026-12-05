/** Local CodeQL-oriented HTML helpers (cool-tech vendor patch). */

export const escRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const HTML_COMMENT = /<!--[\s\S]*?(?:-->|--!>)/gi;
const SCRIPT_BODY = /<script\b[^>]*>([\s\S]*?)<\/script(?:\s[^>]*)?>/gi;
const SCRIPT_BLOCK = /<script\b[^>]*>[\s\S]*?<\/script(?:\s[^>]*)?>/gi;
const SCRIPT_STYLE_PAIR = /<(script|style)\b[^>]*>[\s\S]*?<\/\1(?:\s[^>]*)?>/gi;
const SCRIPT_STYLE_PAIR_CAPTURE = /<(script|style)\b[^>]*>([\s\S]*?)<\/\1(?:\s[^>]*)?>/gi;
const HTML_TAG = /<[^>]*>/g;

function repeatReplace(src, re, repl) {
  let prev;
  let cur = src;
  do {
    prev = cur;
    cur = cur.replace(re, repl);
  } while (cur !== prev);
  return cur;
}

export function stripHtmlComments(html) {
  return repeatReplace(html, HTML_COMMENT, '');
}

export function stripScriptStyleBlocks(html) {
  return repeatReplace(html, SCRIPT_STYLE_PAIR, '');
}

export function stripScriptBlocks(html) {
  return repeatReplace(html, SCRIPT_BLOCK, '');
}

export function stripHtmlTags(html) {
  let cur = stripScriptStyleBlocks(stripHtmlComments(html));
  return repeatReplace(cur, HTML_TAG, '');
}

export function maskHtmlComments(src, pad) {
  return repeatReplace(src, HTML_COMMENT, (m) => pad(m));
}

export function maskScriptStylePaired(src, pad) {
  return repeatReplace(src, SCRIPT_STYLE_PAIR_CAPTURE, (m0, _tag, body) => {
    const open = m0.slice(0, m0.indexOf(body));
    const close = m0.slice(m0.indexOf(body) + body.length);
    return open + pad(body) + close;
  });
}

export function maskScriptStyleBlocks(src, pad) {
  return repeatReplace(src, SCRIPT_STYLE_PAIR, (m) => pad(m));
}

export function extractInlineScriptBodies(src) {
  let scripts = '';
  for (const m of src.matchAll(SCRIPT_BODY)) scripts += m[1] + '\n';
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