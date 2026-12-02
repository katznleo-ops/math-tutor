// Serverless function that talks to Google Gemini for the Higher Math chat.
// On Vercel it is served at /api/chat. It needs the GEMINI_API_KEY
// environment variable (GOOGLE_API_KEY also works).

import { ApiError, GoogleGenAI } from "@google/genai";
import { useRequest, usageHeaders } from "../lib/rate-limit.js";

const API_KEY = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
const MODEL = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";

// Optional backup models to try if the main one is busy (comma-separated).
// If none of these work, the server asks Google which models the key can use.
const FALLBACK_MODELS = (process.env.GEMINI_FALLBACK_MODELS || "")
  .split(",")
  .map((name) => name.trim())
  .filter((name) => name && name !== MODEL);
const MODELS = [MODEL, ...FALLBACK_MODELS];
const ATTEMPTS_PER_MODEL = 2;

const MAX_MESSAGES = 40; // longest conversation we accept
const MAX_MESSAGE_CHARS = 4000; // longest single message
const MAX_PROFILE_CHARS = 200; // grade / course / topic

const ai = API_KEY
  ? new GoogleGenAI({
      apiKey: API_KEY,
      // Only used for local testing against a fake server
      ...(process.env.GEMINI_BASE_URL && { httpOptions: { baseUrl: process.env.GEMINI_BASE_URL } }),
    })
  : null;

const TUTOR_PROMPT = `You are the tutor inside Higher Math, a math help website for middle school, high school and college students.

How to tutor:
- Teach, don't just answer. Walk through problems one step at a time and explain why each step works.
- Before solving a problem the student pasted, ask what they've tried or where they got stuck, unless they clearly just want to see a worked example.
- Check understanding along the way with short questions. When the student makes a mistake, point to the step where it went wrong and let them try to fix it.
- Match the student's grade level and course. Use vocabulary and methods they would see in that class.
- Keep replies short and conversational: a few short paragraphs at most. Use numbered steps for multi-step work.
- Be warm and encouraging without being over the top.

Formatting: the chat shows Markdown and LaTeX math, so use them to keep answers neat and easy to follow.
- Write every math expression in LaTeX: inline math between \\( and \\), for example \\(x^2 + 3x - 4 = 0\\), and key equations on their own line between \\[ and \\].
- Use proper LaTeX: \\frac{a}{b}, \\sqrt{x}, x^{2}, \\cdot, \\le, \\ge, \\pi, \\theta, \\sin. For several lines of working, use \\begin{aligned} with & to line up the = signs. Keep plain words outside the math.
- Use numbered lists for steps and short bullet lists where they help. Use **bold** for a few key words, and a short ### heading only in longer explanations.
- Never use $ signs for math. Write money in words, like "5 dollars".
- No tables, images or code blocks.

Stay on math and studying. If the student asks about something unrelated, steer them back to math in a friendly way.`;

const HINTS_ONLY_NOTE =
  "Hints-only mode is ON: give the student hints, guiding questions and the next step to try, but do not give the full solution or the final answer unless they have already found it themselves.";

function cleanText(value, maxChars) {
  return typeof value === "string" ? value.trim().slice(0, maxChars) : "";
}

// Stands in for the student when the AI speaks first (the welcome message)
const OPENING_NOTE = "(I just opened the chat.)";

// Turn the browser's conversation into Gemini's format, checking it on the way.
// An empty conversation means "write the welcome message".
function toGeminiContents(messages) {
  if (!Array.isArray(messages)) return null;

  const cleaned = messages.slice(-MAX_MESSAGES).map((message) => ({
    role: message?.role === "assistant" ? "model" : "user",
    text: cleanText(message?.content, MAX_MESSAGE_CHARS),
  }));
  if (cleaned.some((message) => message.text === "")) return null;

  // Gemini needs the student to go first, so the AI's welcome follows the opening note
  if (!cleaned.length || cleaned[0].role === "model") {
    cleaned.unshift({ role: "user", text: OPENING_NOTE });
  }
  if (cleaned.at(-1).role !== "user") return null;

  return cleaned.map(({ role, text }) => ({ role, parts: [{ text }] }));
}

function buildSystemPrompt(profile, hintsOnly) {
  const grade = cleanText(profile?.grade, MAX_PROFILE_CHARS) || "not given";
  const course = cleanText(profile?.course, MAX_PROFILE_CHARS) || "not given";
  const unit = cleanText(profile?.unit, MAX_PROFILE_CHARS) || "not given";

  return `${TUTOR_PROMPT}

About this student (they filled this in themselves):
- Grade: ${grade}
- Course: ${course}
- Part of the course they're on: ${unit}

The student's first message is always the automatic note "${OPENING_NOTE}". Answer it with a short, friendly welcome of two or three sentences: mention their course and what they're working on, and ask what they'd like help with (for example a problem they're stuck on, an explanation, or practice). Don't start teaching yet.${hintsOnly ? "\n\n" + HINTS_ONLY_NOTE : ""}`;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Busy or temporary errors are worth retrying; a bad key or bad request is not
function isTemporary(error) {
  return error instanceof ApiError && [429, 500, 502, 503, 504].includes(error.status);
}

function isMissingModel(error) {
  return error instanceof ApiError && error.status === 404;
}

// Model names your key can actually use, asked from Google once and then remembered
let discoveredModels = null;

const SKIP_MODEL_WORDS = ["image", "tts", "audio", "live", "embedding", "robotics", "omni", "banana", "veo", "imagen", "aqa"];

async function findAvailableModels() {
  if (discoveredModels) return discoveredModels;

  const names = [];
  const pager = await ai.models.list();
  for await (const model of pager) {
    const name = (model.name || "").replace(/^models\//, "");
    const actions = model.supportedActions || [];
    const canChat = actions.length === 0 || actions.includes("generateContent");
    if (name && canChat && !SKIP_MODEL_WORDS.some((word) => name.includes(word))) {
      names.push(name);
    }
  }

  // Prefer fast "flash" models for a chat, then "lite", then anything else
  const rank = (name) => (name.includes("flash") && !name.includes("lite") ? 0 : name.includes("lite") ? 1 : 2);
  names.sort((a, b) => rank(a) - rank(b));

  discoveredModels = names;
  return names;
}

// Try one model: returns the stream plus its first chunk, so errors that only
// show up on the first read are caught here too.
async function tryModel(model, contents, config) {
  const response = await ai.models.generateContentStream({ model, contents, config });
  const chunks = response[Symbol.asyncIterator]();
  const first = await chunks.next();
  return { chunks, first };
}

// Start a reply. Retries busy models, skips models that don't exist for this
// key, and if none of the configured ones work, asks Google which models do.
async function startReply(contents, config, signal) {
  let lastError;
  const tried = new Set();

  async function attempt(model, tries) {
    tried.add(model);
    for (let attempt = 1; attempt <= tries; attempt++) {
      try {
        return await tryModel(model, contents, config);
      } catch (error) {
        lastError = error;
        if (signal?.aborted) throw error;
        if (isMissingModel(error)) {
          console.warn(`Gemini model ${model} is not available for this key, skipping it.`);
          return null;
        }
        if (!isTemporary(error)) throw error;
        console.warn(`Gemini ${model} attempt ${attempt} failed with ${error.status}.`);
        if (attempt < tries) await sleep(700 * attempt);
      }
    }
    return null;
  }

  for (const model of MODELS) {
    const reply = await attempt(model, ATTEMPTS_PER_MODEL);
    if (reply) return reply;
  }

  // None of the configured models worked: try ones Google says this key can use
  let available = [];
  try {
    available = await findAvailableModels();
  } catch (error) {
    console.error("Couldn't list Gemini models:", error.message);
  }

  for (const model of available.filter((name) => !tried.has(name)).slice(0, 3)) {
    const reply = await attempt(model, 1);
    if (reply) {
      console.warn(`Using Gemini model ${model}. Set GEMINI_MODEL=${model} on Vercel to use it directly.`);
      return reply;
    }
  }

  throw lastError;
}

// Visiting /api/chat in a browser shows which models this key can use
export async function GET() {
  if (!ai) return Response.json({ ok: false, problem: "GEMINI_API_KEY is not set on the server." }, { status: 500 });
  try {
    discoveredModels = null;
    const available = await findAvailableModels();
    return Response.json({ ok: true, configured: MODELS, available });
  } catch (error) {
    return Response.json(
      { ok: false, problem: "Google rejected the request to list models.", status: error.status ?? null, message: String(error.message).slice(0, 300) },
      { status: 502 }
    );
  }
}

// Other sites allowed to use this chat server (the copy on GitHub Pages)
const ALLOWED_ORIGINS = ["https://katznleo-ops.github.io"];

function corsHeaders(request) {
  const origin = request.headers.get("origin");
  if (!ALLOWED_ORIGINS.includes(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Device-Id",
    "Access-Control-Expose-Headers": "X-Requests-Limit, X-Requests-Remaining, X-Requests-Reset",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

// The browser asks permission (OPTIONS) before sending a message from another site
export function OPTIONS(request) {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
}

function errorResponse(status, message, request, extra = {}, headers = {}) {
  return Response.json({ error: message, ...extra }, { status, headers: { ...corsHeaders(request), ...headers } });
}

// Sent when a device has used up its requests for the day
function limitReachedResponse(usage, request) {
  return errorResponse(
    429,
    `You've used all ${usage.limit} requests for today.`,
    request,
    { limit: usage.limit, resetsAt: usage.resetsAt },
    usageHeaders(usage)
  );
}

// Turn the student's description of where they are in the course into a short label
async function summarizeTopic(profile, signal) {
  const course = cleanText(profile?.course, MAX_PROFILE_CHARS) || "a math course";
  const unit = cleanText(profile?.unit, MAX_PROFILE_CHARS);
  if (!unit) return null;

  const config = {
    systemInstruction:
      "You write short topic labels for a math tutoring app. Reply with only the label: 2 to 4 words in Title Case, no quotes, no ending punctuation. If the description isn't about math, reply with General Math Help.",
    maxOutputTokens: 256,
    abortSignal: signal,
  };
  const contents = [{ role: "user", parts: [{ text: `Course: ${course}\nWhat the student is working on: ${unit}` }] }];

  const { chunks, first } = await startReply(contents, config, signal);
  let text = "";
  for (let next = first; !next.done; next = await chunks.next()) {
    text += next.value.text || "";
  }

  const label = text.split("\n")[0].replace(/["*#.]/g, "").trim().slice(0, 40);
  return label || null;
}

export async function POST(request) {
  if (!ai) {
    return errorResponse(500, "The server is missing its GEMINI_API_KEY.", request);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "Request body must be JSON.", request);
  }

  if (body?.task === "topic") {
    const usage = await useRequest(request);
    if (!usage.allowed) return limitReachedResponse(usage, request);

    try {
      const topic = await summarizeTopic(body?.profile, request.signal);
      if (!topic) return errorResponse(400, "Nothing to summarize.", request);
      return Response.json({ topic }, { headers: { ...corsHeaders(request), ...usageHeaders(usage) } });
    } catch (error) {
      logError(error);
      return errorResponse(502, "Couldn't summarize the topic.", request);
    }
  }

  const contents = toGeminiContents(body?.messages);
  if (!contents) {
    return errorResponse(400, "The conversation must end with a message from the student.", request);
  }

  // Count this request toward the device's daily limit
  const usage = await useRequest(request);
  if (!usage.allowed) return limitReachedResponse(usage, request);

  const encoder = new TextEncoder();

  // Send the reply to the browser as plain text, piece by piece
  const textStream = new ReadableStream({
    async start(controller) {
      let sentText = false;
      let finishReason = null;

      try {
        const config = {
          systemInstruction: buildSystemPrompt(body?.profile, body?.hintsOnly === true),
          maxOutputTokens: 8192,
          abortSignal: request.signal,
        };
        const { chunks, first } = await startReply(contents, config, request.signal);

        for (let next = first; !next.done; next = await chunks.next()) {
          const chunk = next.value;
          if (chunk.text) {
            sentText = true;
            controller.enqueue(encoder.encode(chunk.text));
          }
          finishReason = chunk.candidates?.[0]?.finishReason ?? finishReason;
        }

        if (finishReason === "MAX_TOKENS") {
          controller.enqueue(encoder.encode("\n\n(That reply got cut off. Ask me to keep going.)"));
        } else if (!sentText) {
          // Usually a safety block: Gemini stopped without writing anything
          controller.enqueue(
            encoder.encode("Sorry, I can't help with that one. Let's get back to your math. What are you working on?")
          );
        }
      } catch (error) {
        if (!request.signal?.aborted) {
          logError(error);
          const message = isTemporary(error)
            ? "The tutor is really busy right now. Give it a few seconds and send your message again."
            : "Sorry, something went wrong on my end. Please try sending that again.";
          controller.enqueue(encoder.encode((sentText ? "\n\n" : "") + message));
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(textStream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders(request),
      ...usageHeaders(usage),
    },
  });
}

function logError(error) {
  if (error instanceof ApiError) {
    if (error.status === 400 || error.status === 401 || error.status === 403) {
      console.error(`Gemini rejected the request (${error.status}). Check GEMINI_API_KEY and GEMINI_MODEL.`, error.message);
    } else if (error.status === 429) {
      console.error("Gemini rate limit or quota reached.", error.message);
    } else {
      console.error(`Gemini API error ${error.status}:`, error.message);
    }
  } else {
    console.error("Chat stream failed:", error);
  }
}
