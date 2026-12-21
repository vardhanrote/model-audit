import test from "node:test";
import assert from "node:assert/strict";

import {
  authHeaders,
  resolveApiBaseUrl,
  resolveAuthState,
  withToken,
} from "./auth.js";

test("withToken adds the token as a query parameter", () => {
  assert.equal(
    withToken("http://api/report", "123.abc"),
    "http://api/report?token=123.abc"
  );
  assert.equal(
    withToken("/report?x=1", "a b"),
    "/report?x=1&token=a%20b"
  );
});

test("withToken leaves the URL alone without a token", () => {
  assert.equal(withToken("/report", ""), "/report");
  assert.equal(withToken("/report", null), "/report");
});

test("authHeaders only sends Authorization with a token", () => {
  assert.deepEqual(authHeaders("t"), { Authorization: "Bearer t" });
  assert.deepEqual(authHeaders(""), {});
});

test("an empty API address means same origin", () => {
  assert.equal(resolveApiBaseUrl(""), "");
});

test("a missing API address falls back to the local API", () => {
  assert.equal(resolveApiBaseUrl(undefined), "http://127.0.0.1:8000");
  assert.equal(resolveApiBaseUrl(null), "http://127.0.0.1:8000");
});

test("a trailing slash is removed from the API address", () => {
  assert.equal(
    resolveApiBaseUrl("https://audit.example.com/"),
    "https://audit.example.com"
  );
});

test("resolveAuthState", () => {
  assert.equal(resolveAuthState(null), "open");
  assert.equal(resolveAuthState({ auth_required: false }), "open");
  assert.equal(
    resolveAuthState({ auth_required: true, authenticated: true }),
    "signed-in"
  );
  assert.equal(
    resolveAuthState({ auth_required: true, authenticated: false }),
    "sign-in"
  );
});
