import { expect, test } from "bun:test";
import { createLocalSession } from "../server/local-session.ts";

test("requires a loopback Host and an exact match for browser Origin", () => {
  const session = createLocalSession();
  const accepts = (host: string, origin?: string) => session.acceptsRequest(
    new Request("http://127.0.0.1:8791/api/lab/session", {
      headers: { host, ...(origin === undefined ? {} : { origin }) },
    }),
  );

  expect(accepts("localhost:5173", "http://localhost:5173")).toBe(true);
  expect(accepts("[::1]:8791", "http://[::1]:8791")).toBe(true);
  expect(accepts("127.0.0.1:8791")).toBe(true);
  expect(accepts("localhost:5173", "http://localhost:5174")).toBe(false);
  expect(accepts("localhost:5173", "null")).toBe(false);
  expect(accepts("attacker.example")).toBe(false);
  expect(accepts("localhost:99999")).toBe(false);
  expect(accepts("localhost@attacker.example")).toBe(false);
});

test("each server session accepts only its own full token", () => {
  const session = createLocalSession();
  expect(session.acceptsToken(session.token)).toBe(true);
  expect(session.acceptsToken(createLocalSession().token)).toBe(false);
  expect(session.acceptsToken(session.token.slice(1))).toBe(false);
  expect(session.acceptsToken(null)).toBe(false);
});
