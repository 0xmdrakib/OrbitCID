import { NextResponse } from "next/server";
import { tenantRows } from "@/lib/database";
import { requireSession, unauthorized } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface ConnectionRow {
  id: string;
  name: string;
  endpoint: string;
  key_fingerprint: string;
  state: string;
  last_seen_at: string | null;
  created_at: string;
}

export async function GET(request: Request) {
  const session = await requireSession(request.headers);
  if (!session) return unauthorized();
  const [workspace] = await tenantRows<{
    connections: ConnectionRow[];
    defaultNode: string | null;
    interval: number;
  }>(
    session.user.id,
    `SELECT COALESCE((SELECT json_agg(c ORDER BY created_at ASC, id) FROM
      (SELECT id,name,endpoint,key_fingerprint,state,last_seen_at,created_at
       FROM backend_connections WHERE user_id=$1 AND state='active') c),'[]') AS connections,
      (SELECT active_connection_id FROM user_preferences WHERE user_id=$1) AS "defaultNode",
      (SELECT preferences->'healthInterval' FROM user_preferences WHERE user_id=$1) AS interval`,
    [session.user.id],
  );
  const settings = {
    interval: [0, 60, 300].includes(workspace.interval)
      ? workspace.interval
      : 60,
    defaultNode: workspace.connections.some(
      (c) => c.id === workspace.defaultNode,
    )
      ? workspace.defaultNode
      : null,
  };
  return NextResponse.json(
    { connections: workspace.connections, settings },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
