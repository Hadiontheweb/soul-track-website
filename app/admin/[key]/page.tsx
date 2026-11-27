import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import AdminPanel from "@/components/admin/AdminPanel";
import {
  ADMIN_SESSION_COOKIE,
  isAdminConfigurationReady,
  isValidAdminRouteKey,
  isValidAdminSession,
} from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Archive administration",
  robots: { index: false, follow: false, noarchive: true },
};

export default async function HiddenAdminPage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  if (!isAdminConfigurationReady() || !isValidAdminRouteKey(key)) notFound();

  const cookieStore = await cookies();
  const authenticated = isValidAdminSession(cookieStore.get(ADMIN_SESSION_COOKIE)?.value);

  return <AdminPanel routeKey={key} initialAuthenticated={authenticated} />;
}
