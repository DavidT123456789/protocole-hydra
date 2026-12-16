import { GoogleGenAI } from "@google/genai";
import { GEMINI_TIMEOUT_MS } from "./evaluateIdea";

export const PROTOTYPE_IMAGE_MODEL = "gemini-nano-banana-2.1";

/**
 * Generates a 3D product render data URI for a student's water-saving invention.
 */
export async function generatePrototypeImage(
  apiKey: string,
  title: string,
  description: string,
  abortSignal?: AbortSignal
): Promise<string | null> {
  const ai = new GoogleGenAI({
    apiKey: apiKey.trim(),
  });

  const interaction = await ai.interactions.create(
    {
      model: PROTOTYPE_IMAGE_MODEL,
      input: `A futuristic, high-tech, eco-friendly invention called "${title}". Description: ${description}. Style: 3D render, clean, bright, emerald and cyan colors, professional product design, white background, high quality. No text in the image.`,
      store: false,
      generation_config: {
        thinking_level: "minimal",
      },
    },
    {
      timeout_ms: GEMINI_TIMEOUT_MS,
      retries: { strategy: "none" },
      ...(abortSignal ? { signal: abortSignal } : {}),
    }
  );

  const image = interaction.output_image;
  if (image?.data) {
    const mime = image.mime_type || "image/png";
    return `data:${mime};base64,${image.data}`;
  }

  return null;
}
