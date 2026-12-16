import test from "node:test";
import assert from "node:assert/strict";
import {
  createDevAuthStore,
  DEFAULT_DEV_PASSWORD,
  issueDevSessionToken,
  resolveConfiguredEnvPassword,
  resolveEffectiveDevPassword,
  verifyDevSessionToken,
} from "./devAuthStore";

test("resolveConfiguredEnvPassword ignores empty values and placeholder", () => {
  assert.equal(resolveConfiguredEnvPassword(undefined), "");
  assert.equal(resolveConfiguredEnvPassword("   "), "");
  assert.equal(resolveConfiguredEnvPassword("MY_DEV_PASSWORD"), "");
  assert.equal(resolveConfiguredEnvPassword("  secret-prof  "), "secret-prof");
});

test("resolveEffectiveDevPassword defaults to dev123 when unset or placeholder", () => {
  assert.equal(resolveEffectiveDevPassword(undefined), DEFAULT_DEV_PASSWORD);
  assert.equal(resolveEffectiveDevPassword("   "), DEFAULT_DEV_PASSWORD);
  assert.equal(resolveEffectiveDevPassword("MY_DEV_PASSWORD"), DEFAULT_DEV_PASSWORD);
  assert.equal(resolveEffectiveDevPassword("  custom-pass  "), "custom-pass");
});

test("store reports configured env mode and accepts dev123 when DEV_PASSWORD is unset", async () => {
  const store = createDevAuthStore();
  assert.deepEqual(store.getStatus(undefined), {
    configured: true,
    mode: "env",
  });

  const validDefault = await store.verifyPassword("dev123", undefined);
  assert.deepEqual(validDefault, { ok: true, mode: "env" });

  const wrongDefault = await store.verifyPassword("wrong", undefined);
  assert.equal(wrongDefault.ok, false);
  if (!wrongDefault.ok) assert.equal(wrongDefault.status, 401);

  const blockedSetup = await store.claimInitialPassword("mon-code-classe", undefined);
  assert.equal(blockedSetup.ok, false);
  if (!blockedSetup.ok) assert.equal(blockedSetup.status, 409);
});

test("configured env password overrides default dev123", async () => {
  const store = createDevAuthStore();

  assert.deepEqual(store.getStatus("custom-pass"), {
    configured: true,
    mode: "env",
  });

  const defaultRejected = await store.verifyPassword("dev123", "custom-pass");
  assert.equal(defaultRejected.ok, false);
  if (!defaultRejected.ok) assert.equal(defaultRejected.status, 401);

  const customAccepted = await store.verifyPassword("custom-pass", "custom-pass");
  assert.deepEqual(customAccepted, { ok: true, mode: "env" });
});

test("issueDevSessionToken and verifyDevSessionToken round-trip and reject tampering", async () => {
  const defaultToken = await issueDevSessionToken(undefined);
  assert.match(defaultToken, /^v1\.[0-9a-f]{32}\.[0-9a-f]{64}$/);
  assert.equal(await verifyDevSessionToken(defaultToken, undefined), true);
  assert.equal(await verifyDevSessionToken(`  ${defaultToken}  `, undefined), true);
  assert.equal(await verifyDevSessionToken(defaultToken, "rotated-pass"), false);

  const customToken = await issueDevSessionToken("custom-pass");
  assert.equal(await verifyDevSessionToken(customToken, "custom-pass"), true);
  assert.equal(await verifyDevSessionToken(customToken, undefined), false);

  const parts = customToken.split(".");
  const tamperedSig = `${parts[2].slice(0, -1)}${parts[2].endsWith("0") ? "1" : "0"}`;
  assert.equal(await verifyDevSessionToken(`${parts[0]}.${parts[1]}.${tamperedSig}`, "custom-pass"), false);
  assert.equal(await verifyDevSessionToken("v1.short.sig", "custom-pass"), false);
  assert.equal(await verifyDevSessionToken(null, "custom-pass"), false);
  assert.equal(await verifyDevSessionToken(123, "custom-pass"), false);
});

test("createDevAuthStore exposes session token helpers", async () => {
  const store = createDevAuthStore();
  const token = await store.issueSessionToken("secret-prof");
  assert.equal(await store.verifySessionToken(token, "secret-prof"), true);
  assert.equal(await store.verifySessionToken(token, "other-prof"), false);
});

test("authenticateRequest handles password login, trimmed tokens, and rejects invalid requests", async () => {
  const store = createDevAuthStore();
  const loginRes = await store.authenticateRequest({ password: "secret-prof" }, "secret-prof");
  assert.equal(loginRes.ok, true);
  if (!loginRes.ok) return;

  assert.equal(loginRes.mode, "env");
  assert.match(loginRes.token, /^v1\.[0-9a-f]{32}\.[0-9a-f]{64}$/);

  const tokenRes = await store.authenticateRequest(
    { token: `  ${loginRes.token}  ` },
    "secret-prof"
  );
  assert.deepEqual(tokenRes, { ok: true, mode: "env", token: loginRes.token });

  const invalidTokenRes = await store.authenticateRequest(
    { token: "v1.invalid.token" },
    "secret-prof"
  );
  assert.equal(invalidTokenRes.ok, false);
  if (!invalidTokenRes.ok) assert.equal(invalidTokenRes.status, 401);

  const wrongPasswordWithTokenRes = await store.authenticateRequest(
    { password: "wrong", token: loginRes.token },
    "secret-prof"
  );
  assert.equal(wrongPasswordWithTokenRes.ok, false);
  if (!wrongPasswordWithTokenRes.ok) assert.equal(wrongPasswordWithTokenRes.status, 401);
});
