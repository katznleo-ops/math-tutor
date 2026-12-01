// Daily request limit per device for the Higher Math chat.
//
// Each browser sends a random device ID (made by app.js and kept in its
// localStorage). Every request that reaches the AI counts toward that
// device's limit for the day. Counts reset at midnight UTC.
//
// Counts are stored in Upstash Redis when it's connected to the Vercel
// project (Vercel → Storage → Upstash), so they're shared by every server
// instance. Without it, counts are kept in memory as a rough fallback.

import { Redis } from "@upstash/redis";

export const DAILY_LIMIT = Number(process.env.DAILY_REQUEST_LIMIT) || 100;

const redisUrl = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const redis = redisUrl && redisToken ? new Redis({ url: redisUrl, token: redisToken }) : null;

if (!redis) {
  console.warn(
    "Rate limit: no Upstash Redis connected, so counts are only kept in memory and can reset. " +
      "Connect Upstash Redis to the Vercel project for a reliable limit."
  );
}

// Fallback store: { key: count }, cleared when the day changes
const memoryCounts = new Map();
let memoryDay = "";

const DEVICE_ID_PATTERN = /^[a-zA-Z0-9-]{8,64}$/;

// Who is asking: the device ID if the browser sent a valid one, otherwise the IP address
function clientKey(request) {
  const deviceId = request.headers.get("x-device-id");
  if (deviceId && DEVICE_ID_PATTERN.test(deviceId)) return "device:" + deviceId;

  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  return "ip:" + (ip || "unknown");
}

function todayUTC() {
  return new Date().toISOString().slice(0, 10); // e.g. "2026-12-01"
}

function nextMidnightUTC() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)).toISOString();
}

async function addOne(key) {
  if (redis) {
    const pipeline = redis.pipeline();
    pipeline.incr(key);
    pipeline.expire(key, 60 * 60 * 48); // old days clean themselves up
    const [count] = await pipeline.exec();
    return Number(count);
  }

  const day = todayUTC();
  if (day !== memoryDay) {
    memoryCounts.clear();
    memoryDay = day;
  }
  const count = (memoryCounts.get(key) || 0) + 1;
  memoryCounts.set(key, count);
  return count;
}

// Count one request. Returns whether it's allowed and how many are left today.
export async function useRequest(request) {
  const key = `ratelimit:${todayUTC()}:${clientKey(request)}`;
  const resetsAt = nextMidnightUTC();

  let used;
  try {
    used = await addOne(key);
  } catch (error) {
    // If the counter itself is down, let the student keep working
    console.error("Rate limit check failed, allowing the request:", error.message);
    return { allowed: true, used: null, remaining: null, limit: DAILY_LIMIT, resetsAt };
  }

  return {
    allowed: used <= DAILY_LIMIT,
    used,
    remaining: Math.max(DAILY_LIMIT - used, 0),
    limit: DAILY_LIMIT,
    resetsAt,
  };
}

// Headers that tell the browser how many requests are left
export function usageHeaders(usage) {
  if (!usage || usage.remaining === null) return {};
  return {
    "X-Requests-Limit": String(usage.limit),
    "X-Requests-Remaining": String(usage.remaining),
    "X-Requests-Reset": usage.resetsAt,
  };
}
