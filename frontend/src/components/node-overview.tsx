import { NodePulse } from "./node-pulse";
import { Icon } from "./icons";
import type { Connection, NodeHealth } from "./console-app";

export function NodeOverview({
  locate,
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
  locate: (project: string, view: string) => void;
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
  return (
    <>
      <NodePulse
        key={active.id}
        node={active}
        status={status}
        check={() => check(active)}
        busy={busy}
        open={open}
        locate={locate}
      />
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
                      : "Not checked"}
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
