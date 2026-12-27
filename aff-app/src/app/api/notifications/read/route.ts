import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/server/auth";
import { markAllNotificationsRead } from "@/server/notifications/service";

export async function POST() {
  const profile = await getCurrentProfile();
  if (!profile) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  await markAllNotificationsRead(profile.id);
  return NextResponse.json({ ok: true });
}
