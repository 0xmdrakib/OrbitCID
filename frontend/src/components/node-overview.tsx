import { Icon } from "./icons";
import type { Connection, NodeHealth } from "./console-app";

export function NodeOverview({
  connections,
  active,
  health,
  busy,
  select,
  open,
  check,
  revoke,
  copy,
}: {
  connections: Connection[];
  active?: Connection;
  health: Record<string, NodeHealth>;
  busy: boolean;
  select: (id: string) => void;
  open: (view: string) => void;
  check: (node: Connection) => void;
  revoke: (node: Connection) => void;
  copy: (text: string) => void;
}) {
  if (!active)
    return (
      <section className="first-node">
        <div className="status-panel">
          <Icon name="server" size={38} />
          <h2>Connect your first node</h2>
          <p>
            Run Kubo on your PC or VPS. Pair it once to unlock file storage,
            project API keys and your gateway. Backups are optional.
          </p>
          <button disabled={busy} onClick={() => open("Connect")}>
            Connect node <Icon name="arrow" />
          </button>
        </div>
        <div className="console-panel">
          <p className="eyebrow">Before you start</p>
          <h3>What you’ll need</h3>
          <ul>
            {[
              "A computer or VPS running Docker",
              "An HTTPS address for your server",
              "Access to your server’s terminal",
            ].map((text) => (
              <li key={text}>
                <Icon name="check" size={17} />
                {text}
              </li>
            ))}
          </ul>
        </div>
      </section>
    );
  const status = health[active.id];
  const online = status?.state === "online";
  const down = status?.state === "offline";
  return (
    <>
      <section className="first-node">
        <div className="status-panel">
          <div className="panel-head">
            <span className={"health-pill " + status?.state}>
              <i />
              {online ? "Kubo online" : down ? "Unreachable" : "Checking Kubo…"}
            </span>
            <button
              disabled={busy || status?.state === "checking"}
              onClick={() => check(active)}
            >
              Check now
            </button>
          </div>
          <h2>{active.name}</h2>
          <code>{active.endpoint}</code>
          <dl>
            <div>
              <dt>IPFS peers</dt>
              <dd>{online ? status.peers : "—"}</dd>
            </div>
            <div>
              <dt>Last checked</dt>
              <dd>
                {status?.checkedAt
                  ? new Date(status.checkedAt).toLocaleTimeString()
                  : "—"}
              </dd>
            </div>
          </dl>
          {online &&
            status.repoBytes != null &&
            Number(status.repoLimit) > 0 && (
              <div className="usage">
                <span>Repository storage</span>
                <span>
                  {(status.repoBytes / 1048576).toLocaleString(undefined, {
                    maximumFractionDigits: 1,
                  })}{" "}
                  MiB /{" "}
                  {(status.repoLimit! / 1073741824).toLocaleString(undefined, {
                    maximumFractionDigits: 1,
                  })}{" "}
                  GiB
                </span>
                <progress
                  aria-label="Repository storage"
                  value={status.repoBytes}
                  max={status.repoLimit}
                />
              </div>
            )}
          {down && (
            <details>
              <summary>Troubleshoot connection</summary>
              <p>
                Check the HTTPS address and confirm your agent and Kubo are
                running. After pairing, run this in infra/node:
              </p>
              <pre>
                docker compose --env-file ../../backend/.env restart agent
              </pre>
            </details>
          )}
        </div>
        <div className="console-panel shortcuts">
          <p className="eyebrow">Quick actions</p>
          <button disabled={busy} onClick={() => open("Files")}>
            <Icon name="database" />
            Upload &amp; manage pins
            <Icon name="arrow" />
          </button>
          <button disabled={busy} onClick={() => open("API keys")}>
            <Icon name="link" /> API keys &amp; gateway <Icon name="arrow" />
          </button>
          <button disabled={busy} onClick={() => open("Backups")}>
            <Icon name="shield" />
            Manage backups
            <Icon name="arrow" />
          </button>
          <button disabled={busy} onClick={() => open("Activity")}>
            <Icon name="orbit" />
            View activity
            <Icon name="arrow" />
          </button>
        </div>
      </section>
      <section className="console-panel fleet">
        <div className="panel-head">
          <h2>Nodes ({connections.length})</h2>
          <button
            className="ink-button"
            disabled={busy}
            onClick={() => open("Connect")}
          >
            Connect node <Icon name="link" />
          </button>
        </div>
        {connections.map((node) => {
          const state = health[node.id];
          return (
            <details key={node.id}>
              <summary>
                <Icon name="server" />
                <strong>
                  {node.name}
                  {active.id === node.id && <small>Selected</small>}
                </strong>
                <span className={"node-health " + state?.state}>
                  <i />
                  {state?.state === "online"
                    ? "Online"
                    : state?.state === "offline"
                      ? "Unreachable"
                      : "Checking"}
                </span>
                <Icon name="chevron" />
              </summary>
              <div className="node-detail">
                <small>Endpoint</small>
                <code>{node.endpoint}</code>
                {state?.peerId && (
                  <>
                    <small>Peer ID</small>
                    <code>{state.peerId}</code>
                  </>
                )}
                <small>Key fingerprint</small>
                <code>{node.key_fingerprint}</code>
                <div className="row-buttons">
                  {node.id !== active.id && (
                    <button disabled={busy} onClick={() => select(node.id)}>
                      Select node
                    </button>
                  )}
                  {state?.peerId && (
                    <button onClick={() => copy(state.peerId!)}>
                      Copy peer ID
                    </button>
                  )}
                  <button
                    className="danger-text"
                    disabled={busy}
                    onClick={() => revoke(node)}
                  >
                    Revoke access
                  </button>
                </div>
              </div>
            </details>
          );
        })}
      </section>
    </>
  );
}
