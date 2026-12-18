import { NextResponse } from "next/server";
import { z } from "zod";
import { tenantRows } from "@/lib/database";
import { assertSameOrigin, requireSession, unauthorized } from "@/lib/session";

type Context = { params: Promise<{ id: string }> };
const noStore = { headers: { "Cache-Control": "private, no-store" } };

export async function GET(request: Request, context: Context) {
  const session = await requireSession(request.headers);
  if (!session) return unauthorized();
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success)
    return new Response(null, { status: 404 });
  const [claim] = await tenantRows<{
    state: string;
    connection_id: string | null;
  }>(
    session.user.id,
    `SELECT CASE WHEN p.consumed_at IS NOT NULL THEN 'paired'
                 WHEN p.expires_at <= now() THEN 'expired' ELSE 'waiting' END AS state,
            c.id AS connection_id
       FROM pairing_claims p LEFT JOIN backend_connections c
         ON p.consumed_at IS NOT NULL AND c.user_id=p.user_id
         AND c.name=p.label AND c.state='active'
      WHERE p.id=$1 AND p.user_id=$2`,
    [id, session.user.id],
  );
  return NextResponse.json(claim ?? { state: "expired" }, noStore);
}

export async function DELETE(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
  } catch {
    return new Response(null, { status: 403 });
  }
  const session = await requireSession(request.headers);
  if (!session) return unauthorized();
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success)
    return new Response(null, { status: 404 });
  const removed = await tenantRows(
    session.user.id,
    "DELETE FROM pairing_claims WHERE id=$1 AND user_id=$2 AND consumed_at IS NULL RETURNING id",
    [id, session.user.id],
  );
  return new Response(null, { status: removed.length ? 204 : 409, ...noStore });
}
