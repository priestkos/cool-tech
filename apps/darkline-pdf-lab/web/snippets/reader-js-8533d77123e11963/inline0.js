
function reader_units_to_string(units) {
  let text = "";
  // `apply` has a bounded argument count: copy in chunks rather than spreading every unit.
  for (let i = 0; i < units.length; i += 4096) {
    text += String.fromCharCode.apply(null, units.subarray(i, i + 4096));
  }
  return text;
}

// An empty list is the runtime's default locale, as `undefined` alone means.
function reader_locales(json) {
  const locales = JSON.parse(json);
  return locales.length === 0 ? undefined : locales;
}

// Every failure the browser can report for these calls, as the message Psychoscript throws.
function reader_failure(error) {
  const message = error && error.message !== undefined ? error.message : error;
  return JSON.stringify({ ok: false, message: String(message) });
}

export function reader_intl_date(time, locales_json, options_json) {
  try {
    const format = new Intl.DateTimeFormat(reader_locales(locales_json), JSON.parse(options_json));
    return JSON.stringify({ ok: true, value: format.format(new Date(time)) });
  } catch (error) {
    return reader_failure(error);
  }
}

export function reader_intl_number(kind, value, locales_json, options_json) {
  try {
    const number = kind === "bigint" ? BigInt(value) : Number(value);
    const format = new Intl.NumberFormat(reader_locales(locales_json), JSON.parse(options_json));
    return JSON.stringify({ ok: true, value: format.format(number) });
  } catch (error) {
    return reader_failure(error);
  }
}

export function reader_intl_compare(a, b, locales_json, options_json) {
  try {
    const collator = new Intl.Collator(reader_locales(locales_json), JSON.parse(options_json));
    return JSON.stringify({ ok: true, value: collator.compare(reader_units_to_string(a), reader_units_to_string(b)) });
  } catch (error) {
    return reader_failure(error);
  }
}

// The zone's short name at this instant, or "" when the browser has none: the Rust side then
// spells "UTC+HH:MM" from the offset.
export function reader_tz_designation(utc_ms) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZoneName: "short" }).formatToParts(new Date(utc_ms));
    for (const part of parts) {
      if (part.type === "timeZoneName" && typeof part.value === "string") {
        return part.value;
      }
    }
  } catch (error) {
    // An invalid Date, or an Intl without formatToParts: the offset alone names the zone.
  }
  return "";
}
