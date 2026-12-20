import { useState } from "react";
import { Icon } from "./icons";
import { bytes } from "./console-dialog";
import type { Connection, NodeHealth } from "./console-app";

type ProjectKey = { project: string; expires: number };
type Snapshot = {
  configured: boolean;
  enabled: boolean;
  lastCompletedAt: string | null;
  state: string;
};
export type Summary = {
  projects: { project: string; files: number; private: number }[];
  keys: ProjectKey[];
  count: number;
  snapshot: Snapshot | null;
};
type Props = {
  node: Connection;
  status?: NodeHealth;
  check: () => void;
  busy: boolean;
  open: (name: string) => void;
  locate: (project: string, view: string) => void;
};
function Meter({ used, total }: { used?: number; total?: number }) {
  const percent =
    total && total > 0 && used != null
      ? Math.round((100 * used) / total)
      : null;
  return (
    <div className="orbit-meter">
      <svg width="140" height="140" viewBox="0 0 140 140" aria-hidden="true">
        <circle
          cx="70"
          cy="70"
          r="65"
          fill="none"
          stroke="#ffffff55"
          strokeWidth="5"
          strokeDasharray="1 5.38"
        />
        <circle
          cx="70"
          cy="70"
          r="55"
          fill="none"
          stroke="#ffffff24"
          strokeWidth="8"
        />
        {percent != null && percent > 0 && (
          <circle
            cx="70"
            cy="70"
            r="55"
            fill="none"
            stroke="#ff8347"
            strokeWidth="8"
            pathLength={100}
            strokeDasharray={Math.min(100, percent) + " 100"}
            strokeLinecap="round"
            transform="rotate(-90 70 70)"
          />
        )}
      </svg>
      <div>
        <strong>{percent == null ? "—" : percent === 0 && used ? "<1%" : percent + "%"}</strong>
        <span>Storage</span>
      </div>
    </div>
  );
}
export function NodePulse({ node, status, check, busy, open, locate }: Props) {
  const files = status?.summary?.projects;
  const keys = status?.summary?.keys;
  const snapshot = status?.summary?.snapshot;
  const pending = status?.state !== "offline" && status?.summary === undefined;
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(5);
  const online = status?.state === "online";
  const down = status?.state === "offline";
  const projects = new Map<
    string,
    { files: number; keys: number; private: number }
  >();
  const group = (id: string) => {
    if (!projects.has(id)) projects.set(id, { files: 0, keys: 0, private: 0 });
    return projects.get(id)!;
  };
  for (const f of files || [])
    if (f.project && f.project !== "kubo") {
      const row = group(f.project);
      row.files = f.files;
      row.private = f.private;
    }
  const now = Date.now();
  for (const key of keys || []) {
    const row = group(key.project);
    if (key.expires === 0 || key.expires > now) row.keys++;
  }
  const expiring = keys?.filter(
    (k) => k.expires > now && k.expires - now <= 604800000,
  ).length;
  const rows = [...projects].filter(([id]) =>
    id.includes(query.trim().toLowerCase()),
  );
  const unavailable = pending ? "Checking…" : "Unavailable";
  const encrypted = files?.reduce((sum, f) => sum + f.private, 0) ?? 0;
  const summary = [
    {
      icon: "file",
      title: "Managed CIDs",
      value: files ? status?.summary?.count : "—",
      detail: files
        ? encrypted + (encrypted === 1 ? " encrypted file" : " encrypted files")
        : unavailable,
      view: "Files",
    },
    {
      icon: "key",
      title: "Active keys",
      value: keys ? keys.filter((k) => k.expires === 0 || k.expires > now).length : "—",
      detail: keys
        ? expiring
          ? expiring + " expiring this week"
          : keys.filter((k) => k.expires !== 0 && k.expires <= now).length + " expired"
        : unavailable,
      view: "API keys",
    },
    {
      icon: "shield",
      title: "R2 backups",
      value: !snapshot
        ? "—"
        : !snapshot.configured
          ? "Off"
          : snapshot.state === "running"
            ? "Running"
            : snapshot.state === "failed"
              ? "Failed"
              : snapshot.enabled
                ? "On"
                : "Paused",
      detail: !snapshot
        ? unavailable
        : !snapshot.configured
          ? "Set up recovery"
          : snapshot.lastCompletedAt
            ? "Last success · " +
              new Date(snapshot.lastCompletedAt).toLocaleDateString()
            : "No snapshot yet",
      view: "Backups",
    },
  ] as const;

  return (
    <>
      <section className="node-pulse">
        <div className="pulse-head">
          <span className={"health-pill " + status?.state}>
            <i />
            {online ? "IPFS online" : down ? "Unreachable" : "Checking IPFS…"}
          </span>
          <button
            disabled={
              busy || status?.state === "checking" || (pending && online)
            }
            onClick={check}
          >
            Check now
          </button>
        </div>
        <div className="pulse-inner">
          <div>
            <h2>{node.name}</h2>
            <code>{node.endpoint}</code>
            <div className="pulse-stats">
              <span>
                Remaining quota
                <strong>{status?.repoLimit && status.repoBytes != null
                  ? bytes(Math.max(0, status.repoLimit - status.repoBytes)) : "—"}</strong>
              </span>
              <span>
                Used / IPFS limit
                <strong>{status?.repoBytes != null ? bytes(status.repoBytes) +
                  (status.repoLimit ? " / " + bytes(status.repoLimit) : "") : "—"}</strong>
              </span>
              <span>
                Checked
                <strong>
                  {status?.checkedAt
                    ? new Date(status.checkedAt).toLocaleTimeString()
                    : "—"}
                </strong>
              </span>
            </div>
          </div>
          <Meter used={status?.repoBytes} total={status?.repoLimit} />
        </div>
      </section>
      {down && (
        <div className="notice">
          <div>
            <strong>Your node isn’t responding</strong>
            <p>
              Check your HTTPS proxy, then run this inside infra/node to see
              both services.
            </p>
            <code>docker compose --env-file ../../backend/.env ps</code>
          </div>
        </div>
      )}
      <div className="pulse-cards">
        {summary.map((m) => (
          <button key={m.view} onClick={() => open(m.view)} disabled={busy}>
            <span>
              <Icon name={m.icon} />
              {m.title}
              <Icon name="arrow" size={16} />
            </span>
            <strong>{m.value}</strong>
            <small>{m.detail}</small>
          </button>
        ))}
      </div>
      <section className="console-panel projects">
        <div className="panel-head">
          <h2>Projects</h2>
          {projects.size > 4 && (
            <input
              type="search"
              placeholder="Find a project"
              aria-label="Find a project"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          )}
          <button
            className="ink-button"
            disabled={busy || !online}
            onClick={() => open("New project")}
          >
            + New project
          </button>
        </div>
        {!pending && (!files || !keys) && (
          <p role="status">
            Project data unavailable. Check your connection or rebuild the agent
            from the latest release.
          </p>
        )}
        {pending && !files && <p role="status">Reading project details…</p>}
        {!rows.length && !pending && files && keys && (
          <p>
            {query
              ? "No matching projects."
              : "Start with an upload or a key. Your first project will appear here."}
          </p>
        )}
        {rows.slice(0, limit).map(([id, row]) => (
          <article key={id} className="project-row">
            <div className="project-id">
              <Icon name="folder" />
              <div>
                <strong>{id}</strong>
                <small>
                  {files
                    ? row.files +
                      (row.files === 1 ? " file · " : " files · ") +
                      row.private +
                      " private"
                    : "Files unavailable"}
                </small>
              </div>
            </div>
            <span>
              {keys
                ? row.keys + " active " + (row.keys === 1 ? "key" : "keys")
                : "Keys unavailable"}
            </span>
            <div className="row-buttons">
              <button disabled={busy} onClick={() => locate(id, "Files")}>
                View files
              </button>
              <button disabled={busy} onClick={() => locate(id, "API keys")}>
                Manage keys
              </button>
            </div>
          </article>
        ))}
        {rows.length > limit && (
          <button onClick={() => setLimit((n) => n + 5)}>Show more</button>
        )}
      </section>
    </>
  );
}
