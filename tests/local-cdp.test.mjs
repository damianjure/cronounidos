import { expect, it } from "vitest";
import { localCdpEndpoint } from "../scripts/lib/local-cdp.mjs";
it("does not change default launch without an explicit endpoint", () => {
  expect(localCdpEndpoint(undefined)).toBeNull();
});
it.each(["http://127.0.0.1:9224", "http://127.0.0.1:9224/"])(
  "accepts explicit loopback CDP: %s",
  (url) => {
    expect(localCdpEndpoint(url)).toMatch(/^http:\/\/127\.0\.0\.1:9224$/);
  },
);
it.each([
  "https://127.0.0.1:9224",
  "http://example.com:9224",
  "http://127.0.0.1",
  "http://u:p@localhost:9224",
  "http://localhost:9224/?token=x",
  "http://localhost:9224/#x",
  "http://localhost:9224/other",
  "http://localhost:9224",
  "not-a-url",
])("rejects nonlocal or ambiguous CDP: %s", (url) => {
  expect(() => localCdpEndpoint(url)).toThrow();
});
