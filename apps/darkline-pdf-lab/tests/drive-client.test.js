import { describe, expect, test } from "bun:test";

function install({ stored = null, stamped = "", hostname = "example.test" } = {}) {
  const data = new Map();
  if (stored !== null) data.set("reader-drive-auth", stored);
  globalThis.localStorage = {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => {
      data.set(key, String(value));
    },
  };
  globalThis.document = {
    querySelector: (selector) =>
      selector === 'meta[name="google-client-id"]' ? { content: stamped } : null,
  };
  globalThis.location = { hostname };
  return data;
}

describe("Drive client selection", () => {
  test("prefers a stamped client id and ignores an unreplaced placeholder", async () => {
    install({ stamped: " stamped-client.apps.googleusercontent.com " });
    const stamped = await import(`../web/drive.js?case=stamped-${Date.now()}`);
    expect(stamped.clientId()).toBe("stamped-client.apps.googleusercontent.com");

    install({ stamped: "%READER_GOOGLE_CLIENT_ID%", hostname: "dev.anoma.ly" });
    const placeholder = await import(`../web/drive.js?case=placeholder-${Date.now()}`);
    expect(placeholder.clientId()).toBe(
      "587457122772-h3ekje4ag8ks4ks6uocksh5aahvjgnu8.apps.googleusercontent.com",
    );
  });

  test("wipes a stored token and keeps only the Drive user hint", async () => {
    const data = install({
      stored: JSON.stringify({ connected: true, hint: "user-1", token: "secret", until: 9 }),
    });
    await import(`../web/drive.js?case=wipe-${Date.now()}`);
    expect(JSON.parse(data.get("reader-drive-auth"))).toEqual({ connected: true, hint: "user-1" });
  });
});
