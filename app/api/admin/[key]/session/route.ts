import { NextRequest, NextResponse } from "next/server";
import {
  isAdminConfigurationReady,
  isAdminRequest,
  isValidAdminRouteKey,
} from "@/lib/admin-auth";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params;
  if (!isAdminConfigurationReady() || !isValidAdminRouteKey(key)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  return NextResponse.json(
    { authenticated: isAdminRequest(request) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
