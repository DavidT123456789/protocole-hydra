import { timingSafeStringEqual } from "./apiHelpers";

export type DevAuthMode = "env" | "claimed" | "unconfigured";

export interface DevAuthStatus {
  configured: boolean;
  mode: DevAuthMode;
}

export type ClaimPasswordResult =
  | { ok: true; mode: "claimed" }
  | { ok: false; status: 400 | 409; error: string };

export type VerifyPasswordResult =
  | { ok: true; mode: "env" | "claimed" }
  | { ok: false; status: 401 | 503; error: string; needsSetup?: boolean };

export type AuthenticateDevResult =
  | { ok: true; mode: "env" | "claimed"; token: string }
  | { ok: false; status: 401 | 503; error: string; needsSetup?: boolean };

export const DEFAULT_DEV_PASSWORD = "dev123";

export function resolveConfiguredEnvPassword(rawEnv: string | undefined): string {
  const trimmed = rawEnv?.trim() ?? "";
  return trimmed && trimmed !== "MY_DEV_PASSWORD" ? trimmed : "";
}

export function resolveEffectiveDevPassword(rawEnv: string | undefined): string {
  return resolveConfiguredEnvPassword(rawEnv) || DEFAULT_DEV_PASSWORD;
}

const DEV_SESSION_KEY_PREFIX = "protocole-hydra-dev-session:v1:";
const encoder = new TextEncoder();

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(new ArrayBuffer(hex.length / 2));
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function importDevSessionKey(expectedPassword: string, usages: KeyUsage[]): Promise<CryptoKey> {
  return globalThis.crypto.subtle.importKey(
    "raw",
    encoder.encode(`${DEV_SESSION_KEY_PREFIX}${expectedPassword}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    usages
  );
}

export async function issueDevSessionToken(rawEnv: string | undefined): Promise<string> {
  const expectedPassword = resolveEffectiveDevPassword(rawEnv);
  const nonceBytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const payload = `v1.${bytesToHex(nonceBytes)}`;
  const key = await importDevSessionKey(expectedPassword, ["sign"]);
  const signature = await globalThis.crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  return `${payload}.${bytesToHex(new Uint8Array(signature))}`;
}

export async function verifyDevSessionToken(
  token: unknown,
  rawEnv: string | undefined
): Promise<boolean> {
  if (typeof token !== "string") {
    return false;
  }

  const parts = token.trim().split(".");
  if (parts.length !== 3) {
    return false;
  }

  const [version, nonce, providedSignature] = parts;
  if (
    version !== "v1" ||
    !/^[0-9a-f]{32}$/.test(nonce) ||
    !/^[0-9a-f]{64}$/.test(providedSignature)
  ) {
    return false;
  }

  const key = await importDevSessionKey(resolveEffectiveDevPassword(rawEnv), ["verify"]);
  return globalThis.crypto.subtle.verify(
    "HMAC",
    key,
    hexToBytes(providedSignature),
    encoder.encode(`${version}.${nonce}`)
  );
}

export function createDevAuthStore() {
  function getStatus(_rawEnv: string | undefined): DevAuthStatus {
    return { configured: true, mode: "env" };
  }

  async function claimInitialPassword(
    _password: unknown,
    _rawEnv: string | undefined
  ): Promise<ClaimPasswordResult> {
    return {
      ok: false,
      status: 409,
      error: "Le mot de passe enseignant est déjà défini via le serveur.",
    };
  }

  async function verifyPassword(
    password: unknown,
    rawEnv: string | undefined
  ): Promise<VerifyPasswordResult> {
    const expectedPassword = resolveEffectiveDevPassword(rawEnv);
    const isValid =
      typeof password === "string" &&
      (await timingSafeStringEqual(password.trim(), expectedPassword));

    if (!isValid) {
      return { ok: false, status: 401, error: "Mot de passe incorrect." };
    }

    return { ok: true, mode: "env" };
  }

  async function authenticateRequest(
    body: Record<string, unknown>,
    rawEnv: string | undefined
  ): Promise<AuthenticateDevResult> {
    if (body.password === undefined && "token" in body) {
      if (typeof body.token !== "string" || !(await verifyDevSessionToken(body.token, rawEnv))) {
        return { ok: false, status: 401, error: "Session enseignant invalide ou expirée." };
      }
      return { ok: true, mode: "env", token: body.token.trim() };
    }

    const result = await verifyPassword(body.password, rawEnv);
    if (!result.ok) {
      return result;
    }

    const token = await issueDevSessionToken(rawEnv);
    return { ok: true, mode: result.mode, token };
  }

  return {
    getStatus,
    claimInitialPassword,
    verifyPassword,
    authenticateRequest,
    issueSessionToken: issueDevSessionToken,
    verifySessionToken: verifyDevSessionToken,
  };
}
