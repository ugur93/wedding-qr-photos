import { NextResponse } from "next/server";
import { publicConfig } from "@/lib/config";
import { getSite } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** Names, date and limits for the mobile app (nothing secret). */
export async function GET() {
  return NextResponse.json(publicConfig(await getSite()));
}
