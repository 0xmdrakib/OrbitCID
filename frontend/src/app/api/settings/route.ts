import { NextResponse } from "next/server";
import { z } from "zod";
import { tenantRows, withTenant } from "@/lib/database";
import { assertSameOrigin, requireSession, unauthorized } from "@/lib/session";

const schema = z
  .object({
    defaultNode: z.uuid().nullable(),
    interval: z.union([z.literal(0), z.literal(60), z.literal(300)]),
  })
  .strict();
const privateResponse = { headers: { "Cache-Control": "private, no-store" } };

export async function GET(request: Request) {
  const session = await requireSession(request.headers);
  if (!session) return unauthorized();
  const [row] = await tenantRows<{ node: string | null; interval: number }>(
    session.user.id,
    `SELECT c.id AS node, p.preferences->'healthInterval' AS interval
     FROM user_preferences p LEFT JOIN backend_connections c
       ON c.id=p.active_connection_id AND c.user_id=p.user_id AND c.state='active'
     WHERE p.user_id=$1`,
    [session.user.id],
  );
  return NextResponse.json(
    {
      defaultNode: row?.node ?? null,
      interval: schema.shape.interval.safeParse(row?.interval).data ?? 60,
    },
    privateResponse,
  );
}

export async function PUT(request: Request) {
  try {
    assertSameOrigin(request);
  } catch {
    return new Response(null, { status: 403 });
  }
  const session = await requireSession(request.headers);
  if (!session) return unauthorized();
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const { defaultNode, interval } = parsed.data;
  const saved = await withTenant(session.user.id, async (client) => {
    if (defaultNode) {
      const node = await client.query(
        "SELECT id FROM backend_connections WHERE id=$1 AND user_id=$2 AND state='active' FOR UPDATE",
        [defaultNode, session.user.id],
      );
      if (!node.rowCount) return false;
    }
    await client.query(
      `INSERT INTO user_preferences(user_id,active_connection_id,preferences)
       VALUES ($1,$2,jsonb_build_object('healthInterval',$3::int))
       ON CONFLICT(user_id) DO UPDATE SET active_connection_id=EXCLUDED.active_connection_id,
         preferences=user_preferences.preferences || EXCLUDED.preferences,updated_at=now()`,
      [session.user.id, defaultNode, interval],
    );
    return true;
  });
  if (!saved)
    return NextResponse.json(
      { error: { message: "Choose an active node." } },
      { status: 409 },
    );
  return NextResponse.json(parsed.data, privateResponse);
}
