import test from "node:test";
import assert from "node:assert/strict";
import {
  createDevAuthStore,
  DEFAULT_DEV_PASSWORD,
  resolveConfiguredEnvPassword,
  resolveEffectiveDevPassword,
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
