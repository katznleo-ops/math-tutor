// Serverless function that talks to Claude for the Higher Math chat.
// Deployed on Vercel, it is served at /api/chat. It needs the
// ANTHROPIC_API_KEY environment variable to be set.

import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

const MODEL = "claude-opus-5-5";
const MAX_MESSAGES = 40; // longest conversation we accept
const MAX_MESSAGE_CHARS = 4000; // longest single message
const MAX_PROFILE_CHARS = 200; // grade / course / topic

const TUTOR_PROMPT = `You are the tutor inside Higher Math, a math help website for middle school, high school and college students.

How to tutor:
- Teach, don't just answer. Walk through problems one step at a time and explain why each step works.
- Before solving a problem the student pasted, ask what they've tried or where they got stuck, unless they clearly just want to see a worked example.
- Check understanding along the way with short questions. When the student makes a mistake, point to the step where it went wrong and let them try to fix it.
- Match the student's grade level and course. Use vocabulary and methods they would see in that class.
- Keep replies short and conversational: a few short paragraphs at most. Use numbered steps for multi-step work.
- Be warm and encouraging without being over the top.

Formatting: the chat shows plain text only. Do not use Markdown (no **, #, or tables) and do not use LaTeX. Write math in plain text, for example x^2 + 3x - 4 = 0, sqrt(2), (a + b)/c, or use symbols like ×, ÷, ≤, ≥, π, θ.

Stay on math and studying. If the student asks about something unrelated, steer them back to math in a friendly way.`;

const HINTS_ONLY_NOTE =
  "Hints-only mode is on: give the student hints, guiding questions and the next step to try, but do not give the full solution or the final answer unless they have already found it themselves.";

function cleanText(value, maxChars) {
  return typeof value === "string" ? value.trim().slice(0, maxChars) : "";
}

// Make sure the browser sent a sensible conversation before passing it on
function cleanMessages(messages) {
  if (!Array.isArray(messages) || messages.length === 0) return null;

  const cleaned = messages.slice(-MAX_MESSAGES).map((message) => ({
    role: message?.role === "assistant" ? "assistant" : "user",
    content: cleanText(message?.content, MAX_MESSAGE_CHARS),
  }));

  // Claude needs the conversation to start with the student and end with the student
  while (cleaned.length && cleaned[0].role !== "user") cleaned.shift();
  if (!cleaned.length || cleaned.at(-1).role !== "user") return null;
  if (cleaned.some((message) => message.content === "")) return null;

  return cleaned;
}

function buildSystemPrompt(profile) {
  const grade = cleanText(profile?.grade, MAX_PROFILE_CHARS) || "not given";
  const course = cleanText(profile?.course, MAX_PROFILE_CHARS) || "not given";
  const unit = cleanText(profile?.unit, MAX_PROFILE_CHARS) || "not given";

  return `${TUTOR_PROMPT}

About this student (they filled this in themselves):
- Grade: ${grade}
- Course: ${course}
- Part of the course they're on: ${unit}

The website has already greeted the student and told them what you can help with, so jump straight into helping.`;
}

function errorResponse(status, message) {
  return Response.json({ error: message }, { status });
}

export async function POST(request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return errorResponse(500, "The server is missing its ANTHROPIC_API_KEY.");
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "Request body must be JSON.");
  }

  const messages = cleanMessages(body?.messages);
  if (!messages) {
    return errorResponse(400, "The conversation must end with a message from the student.");
  }

  // Hints-only is a mid-conversation system note, so turning it on or off
  // doesn't change the cached start of the conversation.
  if (body?.hintsOnly === true) {
    messages.push({ role: "system", content: HINTS_ONLY_NOTE });
  }

  const stream = client.beta.messages.stream(
    {
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: "medium" },
      // If Claude Opus 5.5 declines a message, the API retries it on a fallback model
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      cache_control: { type: "ephemeral" },
      system: buildSystemPrompt(body?.profile),
      messages,
    },
    { signal: request.signal }
  );

  const encoder = new TextEncoder();

  // Send the reply to the browser as plain text, piece by piece
  const textStream = new ReadableStream({
    async start(controller) {
      let sentText = false;
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            sentText = true;
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }

        const finalMessage = await stream.finalMessage();
        if (finalMessage.stop_reason === "refusal") {
          controller.enqueue(
            encoder.encode(
              (sentText ? "\n\n" : "") +
                "Sorry, I can't help with that one. Let's get back to your math. What are you working on?"
            )
          );
        } else if (finalMessage.stop_reason === "max_tokens") {
          controller.enqueue(encoder.encode("\n\n(That reply got cut off. Ask me to keep going.)"));
        }
      } catch (error) {
        if (!request.signal?.aborted) {
          logError(error);
          controller.enqueue(
            encoder.encode(
              (sentText ? "\n\n" : "") +
                "Sorry, something went wrong on my end. Please try sending that again."
            )
          );
        }
      } finally {
        controller.close();
      }
    },
    cancel() {
      stream.abort();
    },
  });

  return new Response(textStream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function logError(error) {
  if (error instanceof Anthropic.AuthenticationError) {
    console.error("Anthropic API key was rejected. Check ANTHROPIC_API_KEY.");
  } else if (error instanceof Anthropic.RateLimitError) {
    console.error("Rate limited by the Anthropic API.");
  } else if (error instanceof Anthropic.APIError) {
    console.error(`Anthropic API error ${error.status}:`, error.message);
  } else {
    console.error("Chat stream failed:", error);
  }
}
