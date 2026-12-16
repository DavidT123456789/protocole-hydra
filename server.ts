import dotenv from "dotenv";
import express, { type NextFunction, type Request, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";
import {
  MAX_API_BODY_BYTES,
  isPlainObject,
  sleep,
} from "./shared/apiHelpers";
import { createDevAuthStore } from "./shared/devAuthStore";
import { DEV_ANSWERS } from "./shared/devAnswers";
import {
  GEMINI_TIMEOUT_MS,
  classifyEvaluateError,
  evaluateStudentIdea,
  validateIdeaInput,
} from "./shared/evaluateIdea";
import { FALLBACK_PROTOTYPE_DATA_URI } from "./shared/fallbackPrototype";

dotenv.config({ path: ".env.local" });
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const FAILURE_DELAY_MS = 300;
const KNOWN_API_POST_PATHS = new Set([
  "/api/dev-auth",
  "/api/dev-auth/setup",
  "/api/evaluate",
  "/api/generate",
]);
const KNOWN_API_GET_PATHS = new Set(["/api/dev-auth/status"]);
const devAuthStore = createDevAuthStore();

function setBaseSecurityHeaders(res: Response) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
}

function setApiSecurityHeaders(res: Response) {
  setBaseSecurityHeaders(res);
  res.setHeader("Cache-Control", "no-store");
}

function isAllowedOrigin(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    return false;
  }

  if (parsedOrigin.protocol !== "http:" && parsedOrigin.protocol !== "https:") {
    return false;
  }

  const forwardedHost = req.headers["x-forwarded-host"];
  const rawHost = Array.isArray(forwardedHost)
    ? forwardedHost[0]
    : forwardedHost || req.headers.host || "";
  const expectedHost = rawHost.split(",")[0].trim().toLowerCase();

  return Boolean(expectedHost) && parsedOrigin.host.toLowerCase() === expectedHost;
}

function createRequestAbortSignal(req: Request, res: Response): AbortSignal {
  const controller = new AbortController();
  res.on("close", () => {
    if (!res.writableEnded) {
      controller.abort();
    }
  });
  req.on("aborted", () => {
    controller.abort();
  });
  return controller.signal;
}

async function startServer() {
  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  // Base security headers on all responses (omit X-Frame-Options on HTML for iframe embedding)
  app.use((_req, res, next) => {
    setBaseSecurityHeaders(res);
    next();
  });

  // Guard all /api/* requests before body parsing
  app.use("/api", (req: Request, res: Response, next: NextFunction) => {
    setApiSecurityHeaders(res);

    const fullPath = `/api${req.path}`;
    const isKnownGet = KNOWN_API_GET_PATHS.has(fullPath);
    const isKnownPost = KNOWN_API_POST_PATHS.has(fullPath);

    if (!isKnownGet && !isKnownPost) {
      res.status(404).json({ error: "Route API introuvable." });
      return;
    }

    if (!isAllowedOrigin(req)) {
      res.status(403).json({ error: "Origine non autorisée." });
      return;
    }

    if (isKnownGet && req.method === "GET") {
      next();
      return;
    }

    if (!isKnownPost || req.method !== "POST") {
      res.setHeader("Allow", isKnownGet ? "GET" : "POST");
      res.status(405).json({ error: "Méthode non autorisée." });
      return;
    }

    const contentType = (req.headers["content-type"] || "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    if (contentType !== "application/json") {
      res.status(415).json({ error: "Content-Type application/json requis." });
      return;
    }

    const contentLengthHeader = req.headers["content-length"];
    if (contentLengthHeader) {
      const declaredLength = Number(contentLengthHeader);
      if (Number.isFinite(declaredLength) && declaredLength > MAX_API_BODY_BYTES) {
        res.status(413).json({ error: "Requête trop volumineuse (max 64 Ko)." });
        return;
      }
    }

    next();
  });

  app.use("/api", express.json({ limit: MAX_API_BODY_BYTES, strict: true }));

  // Handle JSON parse & body-too-large errors cleanly
  app.use("/api", (err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (!err) {
      next();
      return;
    }
    setApiSecurityHeaders(res);

    const status =
      typeof (err as { status?: unknown }).status === "number"
        ? (err as { status: number }).status
        : 400;
    const type = (err as { type?: unknown }).type;

    if (status === 413 || type === "entity.too.large") {
      res.status(413).json({ error: "Requête trop volumineuse (max 64 Ko)." });
      return;
    }

    const payload: Record<string, string> = {
      error: "Corps de requête JSON invalide.",
    };
    if (req.path === "/evaluate") {
      payload.code = "INVALID_JSON";
    }
    res.status(400).json(payload);
  });

  // GET /api/dev-auth/status
  app.get("/api/dev-auth/status", (_req: Request, res: Response) => {
    res.json(devAuthStore.getStatus(process.env.DEV_PASSWORD));
  });

  // POST /api/dev-auth/setup (one-time first-run claim when DEV_PASSWORD is unset)
  app.post("/api/dev-auth/setup", async (req: Request, res: Response) => {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: "Corps de requête JSON invalide." });
      return;
    }

    const result = await devAuthStore.claimInitialPassword(
      req.body.password,
      process.env.DEV_PASSWORD
    );
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json({ answers: DEV_ANSWERS, mode: result.mode });
  });

  // POST /api/dev-auth
  app.post("/api/dev-auth", async (req: Request, res: Response) => {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: "Corps de requête JSON invalide." });
      return;
    }

    const result = await devAuthStore.verifyPassword(
      req.body.password,
      process.env.DEV_PASSWORD
    );

    if (!result.ok) {
      if (result.status === 401) {
        await sleep(FAILURE_DELAY_MS);
      }
      res.status(result.status).json({
        error: result.error,
        ...(result.needsSetup ? { needsSetup: true } : {}),
      });
      return;
    }

    res.json({ answers: DEV_ANSWERS, mode: result.mode });
  });

  // POST /api/evaluate
  app.post("/api/evaluate", async (req: Request, res: Response) => {
    if (!isPlainObject(req.body)) {
      res.status(400).json({
        error: "Corps de requête JSON invalide.",
        code: "INVALID_JSON",
      });
      return;
    }

    const validation = validateIdeaInput(req.body.idea);
    if (validation.ok === false) {
      res.status(400).json({
        error: validation.error,
        code: "INVALID_INPUT",
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error: "Le service d'évaluation IA n'est pas configuré sur le serveur.",
        code: "SERVICE_UNAVAILABLE",
      });
      return;
    }

    try {
      const signal = createRequestAbortSignal(req, res);
      const data = await evaluateStudentIdea(apiKey, validation.idea, signal);
      if (res.writableEnded || signal.aborted) return;
      res.json(data);
    } catch (error: unknown) {
      if (res.writableEnded || req.destroyed) return;
      console.error("Gemini evaluation error:", error);
      const classified = classifyEvaluateError(error);
      res.status(classified.status).json({
        error: classified.error,
        code: classified.code,
      });
    }
  });

  // POST /api/generate
  app.post("/api/generate", async (req: Request, res: Response) => {
    const fallbackImageUrl = FALLBACK_PROTOTYPE_DATA_URI;

    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: "Corps de requête JSON invalide." });
      return;
    }

    const rawTitle = req.body.title;
    const rawDescription = req.body.description;

    if (typeof rawTitle !== "string" || typeof rawDescription !== "string") {
      res.status(400).json({ error: "Titre ou description manquant." });
      return;
    }

    const title = Array.from(rawTitle.trim()).slice(0, 120).join("");
    const description = Array.from(rawDescription.trim()).slice(0, 600).join("");
    if (!title || !description) {
      res.status(400).json({ error: "Titre ou description manquant." });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.json({ imageUrl: fallbackImageUrl, isFallback: true });
      return;
    }

    try {
      const signal = createRequestAbortSignal(req, res);
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          timeout: GEMINI_TIMEOUT_MS,
          retryOptions: {
            attempts: 1,
          },
        },
      });
      const imageModel = await ai.models.generateContent({
        model: "gemini-2.5-flash-image",
        contents: {
          parts: [
            {
              text: `A futuristic, high-tech, eco-friendly invention called "${title}". Description: ${description}. Style: 3D render, clean, bright, emerald and cyan colors, professional product design, white background, high quality. No text in the image.`,
            },
          ],
        },
        config: {
          abortSignal: signal,
        },
      });

      let imageUrl: string | null = null;
      const parts = imageModel.candidates?.[0]?.content?.parts || [];
      for (const part of parts) {
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType || "image/png";
          imageUrl = `data:${mime};base64,${part.inlineData.data}`;
          break;
        }
      }

      if (res.writableEnded || signal.aborted) return;

      if (imageUrl) {
        res.json({ imageUrl, isFallback: false });
        return;
      }

      res.json({ imageUrl: fallbackImageUrl, isFallback: true });
    } catch (error) {
      if (res.writableEnded || req.destroyed) return;
      console.error("Image generation failed, using fallback image:", error);
      res.json({ imageUrl: fallbackImageUrl, isFallback: true });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const publicDir = path.resolve(__dirname, "public");
    const staticAssetOpts = {
      setHeaders: (res: Response) => {
        res.setHeader(
          "Cache-Control",
          "public, max-age=86400, stale-while-revalidate=604800"
        );
      },
    };
    app.use("/v2", express.static(path.join(publicDir, "v2"), staticAssetOpts));
    app.use(
      "/chapters",
      express.static(path.join(publicDir, "chapters"), staticAssetOpts)
    );

    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(
        express.static(distDir, {
          setHeaders: (res, filePath) => {
            const rel = path.relative(distDir, filePath).split(path.sep).join("/");
            if (rel === "index.html") {
              res.setHeader("Cache-Control", "no-cache");
            } else if (rel.startsWith("assets/")) {
              res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
            } else if (rel.startsWith("v2/") || rel.startsWith("chapters/")) {
              res.setHeader(
                "Cache-Control",
                "public, max-age=604800, stale-while-revalidate=86400"
              );
            }
          },
        })
      );
      app.get("*", (_req: Request, res: Response) => {
        res.setHeader("Cache-Control", "no-cache");
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
