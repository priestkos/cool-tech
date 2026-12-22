
export function systemLanguages() {
  const list = globalThis.navigator?.languages;
  if (Array.isArray(list) && list.length > 0) return list.map(String);
  const one = globalThis.navigator?.language;
  return one ? [String(one)] : [];
}
