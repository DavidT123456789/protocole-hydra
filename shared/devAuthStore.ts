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

export const DEFAULT_DEV_PASSWORD = "dev123";

export function resolveConfiguredEnvPassword(rawEnv: string | undefined): string {
  const trimmed = rawEnv?.trim() ?? "";
  return trimmed && trimmed !== "MY_DEV_PASSWORD" ? trimmed : "";
}

export function resolveEffectiveDevPassword(rawEnv: string | undefined): string {
  return resolveConfiguredEnvPassword(rawEnv) || DEFAULT_DEV_PASSWORD;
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

  return {
    getStatus,
    claimInitialPassword,
    verifyPassword,
  };
}
