// Lets the web version of the Expo app call this API from another address (CORS).
// The iPhone/Android apps don't need this. Set ALLOWED_ORIGINS="https://app.example.com,http://localhost:8081".
import { NextResponse, type NextRequest } from "next/server";

const allowed = (process.env.ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((s) => s.trim().replace(/\/+$/, ""))
  .filter(Boolean);

export function middleware(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin || !allowed.includes(origin)) return NextResponse.next();

  const headers = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "3600",
    Vary: "Origin",
  };
  if (req.method === "OPTIONS") return new NextResponse(null, { status: 204, headers });
  const res = NextResponse.next();
  for (const [k, v] of Object.entries(headers)) res.headers.set(k, v);
  return res;
}

export const config = { matcher: "/api/:path*" };
