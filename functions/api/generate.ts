import { readBoundedJsonObject } from "../../shared/apiHelpers";
import { FALLBACK_PROTOTYPE_DATA_URI } from "../../shared/fallbackPrototype";
import { generatePrototypeImage } from "../../shared/generatePrototype";

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};

export async function onRequestPost({
  request,
  env,
}: {
  request: Request;
  env: Record<string, string | undefined>;
}) {
  const fallbackImageUrl = FALLBACK_PROTOTYPE_DATA_URI;

  const parsedBody = await readBoundedJsonObject(request);
  if (parsedBody.ok === false) {
    return new Response(JSON.stringify({ error: parsedBody.error }), {
      status: parsedBody.status,
      headers: JSON_HEADERS,
    });
  }

  const rawTitle = parsedBody.data.title;
  const rawDescription = parsedBody.data.description;

  if (typeof rawTitle !== "string" || typeof rawDescription !== "string") {
    return new Response(JSON.stringify({ error: "Titre ou description manquant." }), {
      status: 400,
      headers: JSON_HEADERS,
    });
  }

  const title = Array.from(rawTitle.trim()).slice(0, 120).join("");
  const description = Array.from(rawDescription.trim()).slice(0, 600).join("");
  if (!title || !description) {
    return new Response(JSON.stringify({ error: "Titre ou description manquant." }), {
      status: 400,
      headers: JSON_HEADERS,
    });
  }

  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return new Response(
      JSON.stringify({ imageUrl: fallbackImageUrl, isFallback: true }),
      { headers: JSON_HEADERS }
    );
  }

  try {
    const imageUrl = await generatePrototypeImage(apiKey, title, description, request.signal);

    if (imageUrl) {
      return new Response(JSON.stringify({ imageUrl, isFallback: false }), {
        headers: JSON_HEADERS,
      });
    }

    return new Response(
      JSON.stringify({ imageUrl: fallbackImageUrl, isFallback: true }),
      { headers: JSON_HEADERS }
    );
  } catch (error) {
    console.error("Image generation failed, using fallback image:", error);
    return new Response(
      JSON.stringify({ imageUrl: fallbackImageUrl, isFallback: true }),
      { headers: JSON_HEADERS }
    );
  }
}
