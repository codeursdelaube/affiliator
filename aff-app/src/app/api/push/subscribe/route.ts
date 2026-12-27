import { NextResponse } from "next/server";
import { z } from "zod";
import { env } from "@/lib/env";
import { getCurrentProfile } from "@/server/auth";
import { db } from "@/server/db";
import { isPushConfigured } from "@/server/notifications/push";

const subscribeSchema = z.object({
  endpoint: z.url().max(2000),
  keys: z.object({
    p256dh: z.string().min(10).max(500),
    auth: z.string().min(5).max(200),
  }),
});

/** Retourne la clé publique VAPID et indique si le navigateur est déjà connu. */
export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const configured = isPushConfigured();
  const count = configured ? await db.pushSubscription.count({ where: { profileId: profile.id } }) : 0;
  return NextResponse.json({
    configured,
    publicKey: configured ? env().VAPID_PUBLIC_KEY : null,
    subscribedCount: count,
  });
}

/** Enregistre ou met à jour l'abonnement Web Push du navigateur connecté. */
export async function POST(request: Request) {
  const profile = await getCurrentProfile();
  if (!profile) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!isPushConfigured()) return NextResponse.json({ error: "not_configured" }, { status: 503 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = subscribeSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "invalid_subscription" }, { status: 400 });

  const ua = request.headers.get("user-agent")?.slice(0, 200) ?? null;
  await db.pushSubscription.upsert({
    where: { endpoint: parsed.data.endpoint },
    create: {
      profileId: profile.id,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
      userAgent: ua,
    },
    update: {
      profileId: profile.id,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
      userAgent: ua,
    },
  });
  return NextResponse.json({ ok: true });
}

/** Supprime un abonnement Web Push. */
export async function DELETE(request: Request) {
  const profile = await getCurrentProfile();
  if (!profile) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  let body: { endpoint?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  if (typeof body.endpoint === "string" && body.endpoint.length > 0) {
    await db.pushSubscription.deleteMany({ where: { profileId: profile.id, endpoint: body.endpoint } });
  }
  return NextResponse.json({ ok: true });
}
