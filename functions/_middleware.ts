import { MAX_API_BODY_BYTES } from "../shared/apiHelpers";

const KNOWN_API_POST_PATHS = new Set(["/api/dev-auth", "/api/evaluate", "/api/generate"]);
const KNOWN_API_GET_PATHS = new Set(["/api/dev-auth/status"]);

const BASE_SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

const API_SECURITY_HEADERS: Record<string, string> = {
  ...BASE_SECURITY_HEADERS,
  "X-Frame-Options": "DENY",
  "Cache-Control": "no-store",
};

function apiJsonResponse(body: Record<string, unknown>, status: number, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...API_SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

function withSecurityHeaders(response: Response, isApi: boolean): Response {
  const headers = new Headers(response.headers);
  const securityHeaders = isApi ? API_SECURITY_HEADERS : BASE_SECURITY_HEADERS;
  for (const [key, value] of Object.entries(securityHeaders)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export async function onRequest(context: {
  request: Request;
  next: () => Promise<Response>;
}): Promise<Response> {
  const { request, next } = context;
  const url = new URL(request.url);
  const isApi = url.pathname.startsWith("/api/");

  if (!isApi) {
    const response = await next();
    const secured = withSecurityHeaders(response, false);
    if (
      request.method === "GET" &&
      (url.pathname.startsWith("/v2/") || url.pathname.startsWith("/chapters/")) &&
      /\.(webp|png|jpe?g|svg)$/i.test(url.pathname) &&
      secured.ok
    ) {
      const headers = new Headers(secured.headers);
      headers.set("Cache-Control", "public, max-age=604800, stale-while-revalidate=86400");
      return new Response(secured.body, {
        status: secured.status,
        statusText: secured.statusText,
        headers,
      });
    }
    return secured;
  }

  const isKnownGet = KNOWN_API_GET_PATHS.has(url.pathname);
  const isKnownPost = KNOWN_API_POST_PATHS.has(url.pathname);

  if (!isKnownGet && !isKnownPost) {
    return apiJsonResponse({ error: "Route API introuvable." }, 404);
  }

  const origin = request.headers.get("origin");
  if (origin !== null) {
    let isSameOrigin = false;
    try {
      isSameOrigin = origin === url.origin && new URL(origin).origin === url.origin;
    } catch {
      isSameOrigin = false;
    }
    if (!isSameOrigin) {
      return apiJsonResponse({ error: "Origine non autorisée." }, 403);
    }
  }

  if (isKnownGet && request.method === "GET") {
    const response = await next();
    return withSecurityHeaders(response, true);
  }

  if (!isKnownPost || request.method !== "POST") {
    return apiJsonResponse(
      { error: "Méthode non autorisée." },
      405,
      { Allow: isKnownGet ? "GET" : "POST" }
    );
  }

  const contentType = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    return apiJsonResponse({ error: "Content-Type application/json requis." }, 415);
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_API_BODY_BYTES) {
      return apiJsonResponse({ error: "Requête trop volumineuse (max 64 Ko)." }, 413);
    }
  }

  const response = await next();
  return withSecurityHeaders(response, true);
}
