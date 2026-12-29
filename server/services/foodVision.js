// "AI Food Snap": photo -> dish name + calorie estimate, via a vision model.
// Supports Google Gemini or Anthropic Claude; whichever API key you set in .env.
const { z } = require("zod");
const config = require("../config");
const { AppError } = require("../middleware/errorHandler");

const PROMPT = `You are a nutrition assistant inside a calorie-tracking app. Look at the photo and identify the food or meal.
Estimate the TOTAL calories of the portion that is visible, assuming a typical home-cooked or restaurant portion.
Reply with ONLY a JSON object (no markdown, no commentary) in exactly this shape:
{"name": "short dish name in English", "calories": 0, "items": [{"name": "item", "calories": 0}], "confidence": "low"}
"confidence" must be one of: "low", "medium", "high".
If there is no food in the image, reply with {"name": "", "calories": 0, "items": [], "confidence": "low"}.`;

const resultSchema = z.object({
  name: z.string().trim().max(200),
  calories: z.coerce.number().min(0).max(100000),
  items: z
    .array(z.object({ name: z.string().trim().max(200), calories: z.coerce.number().min(0).max(100000) }))
    .max(30)
    .default([]),
  confidence: z.enum(["low", "medium", "high"]).default("medium"),
});

const unreadable = () =>
  new AppError(502, "The AI returned an answer we could not read. Please try again or log the food manually.", "AI_BAD_RESPONSE");

/** Pull a JSON object out of model text (handles ```json fences and chatter). */
function parseModelJson(text) {
  if (typeof text !== "string") throw unreadable();
  const cleaned = text.replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) throw unreadable();
  let raw;
  try {
    raw = JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    throw unreadable();
  }
  const parsed = resultSchema.safeParse(raw);
  if (!parsed.success) throw unreadable();

  const { name, calories, items, confidence } = parsed.data;
  const kcal = Math.round(Math.min(calories, 3000));
  if (!name || kcal < 1) {
    throw new AppError(422, "We couldn't recognise any food in that photo. Try a clearer picture, or log it manually.", "NO_FOOD");
  }
  return {
    name: name.slice(0, 100),
    calories: kcal,
    items: items.filter((i) => i.name).map((i) => ({ name: i.name.slice(0, 100), calories: Math.round(Math.min(i.calories, 3000)) })),
    confidence,
  };
}

/** Identify the real image type from its first bytes (never trust the client's MIME header). */
function sniffImageType(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  if (buf.subarray(0, 4).toString("ascii") === "GIF8") return "image/gif";
  return null;
}

function isConfigured() {
  const { provider, geminiKey, anthropicKey } = config.ai;
  return (provider === "gemini" && !!geminiKey) || (provider === "anthropic" && !!anthropicKey);
}

function providerError(status, provider) {
  if (status === 429) return new AppError(503, "The AI service is busy right now. Please try again in a minute, or log the food manually.", "AI_BUSY");
  if (status === 401 || status === 403) {
    console.error(`[ai] ${provider} rejected the API key (HTTP ${status}). Check your key and model name in .env`);
    return new AppError(503, "AI food recognition is not configured correctly on this server.", "AI_MISCONFIGURED");
  }
  return new AppError(502, "The AI service had a problem. Please try again or log the food manually.", "AI_UPSTREAM");
}

async function callGemini({ buffer, mimeType }, fetchImpl) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.ai.geminiModel)}:generateContent`;
  const res = await fetchImpl(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": config.ai.geminiKey },
    body: JSON.stringify({
      contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: mimeType, data: buffer.toString("base64") } }] }],
      generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
    }),
    signal: AbortSignal.timeout(config.ai.timeoutMs),
  });
  if (!res.ok) {
    console.error("[ai] gemini error", res.status, (await res.text()).slice(0, 300));
    throw providerError(res.status, "gemini");
  }
  const data = await res.json();
  return (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("");
}

async function callAnthropic({ buffer, mimeType }, fetchImpl) {
  const res = await fetchImpl("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": config.ai.anthropicKey, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: config.ai.anthropicModel,
      max_tokens: 600,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mimeType, data: buffer.toString("base64") } },
            { type: "text", text: PROMPT },
          ],
        },
      ],
    }),
    signal: AbortSignal.timeout(config.ai.timeoutMs),
  });
  if (!res.ok) {
    console.error("[ai] anthropic error", res.status, (await res.text()).slice(0, 300));
    throw providerError(res.status, "anthropic");
  }
  const data = await res.json();
  return (data?.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
}

async function analyzeFoodImage(input, { fetchImpl = fetch } = {}) {
  let text;
  try {
    text = config.ai.provider === "gemini" ? await callGemini(input, fetchImpl) : await callAnthropic(input, fetchImpl);
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (err.name === "TimeoutError" || err.name === "AbortError") {
      throw new AppError(504, "The AI took too long to answer. Please try again or log the food manually.", "AI_TIMEOUT");
    }
    console.error("[ai] request failed", err);
    throw new AppError(502, "Could not reach the AI service. Please try again or log the food manually.", "AI_UPSTREAM");
  }
  return parseModelJson(text);
}

module.exports = { isConfigured, analyzeFoodImage, parseModelJson, sniffImageType };
