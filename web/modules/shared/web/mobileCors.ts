import { MOBILE_CORS_MAX_AGE_SECONDS } from "@/modules/shared/constant/integration/mobile";

export function buildMobileCorsHeaders(request: Request): Headers {
  const origin = request.headers.get("Origin") ?? "";
  const allowedOrigins = (process.env.MOBILE_APP_ORIGINS ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  const headers = new Headers();
  headers.set("Vary", "Origin");
  if (!allowedOrigins.includes(origin)) return headers;

  headers.set("Access-Control-Allow-Origin", origin);
  headers.set("Access-Control-Allow-Methods", "GET, PATCH, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
  headers.set("Access-Control-Max-Age", String(MOBILE_CORS_MAX_AGE_SECONDS));
  return headers;
}
