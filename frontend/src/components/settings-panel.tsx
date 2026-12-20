import { Icon } from "./icons";
import Link from "next/link";
import { useState } from "react";

export type Preferences = { defaultNode: string | null; interval: number };

export function SettingsPanel({
  nodes,
  preferences,
  busy,
  update,
  user,
  open,
}: {
  user: { name: string; email?: string; image?: string | null };
  open: (view: string) => void;
  nodes: { id: string; name: string }[];
  preferences: Preferences | null;
  busy: boolean;
  update: (value?: Preferences) => void;
}) {
  const [draft, setDraft] = useState<Preferences | null>(null);
  const savedNode = nodes.some((n) => n.id === preferences?.defaultNode)
    ? preferences?.defaultNode
    : nodes[0]?.id ?? null;
  const value = draft ?? {
    defaultNode: savedNode ?? null,
    interval: preferences?.interval ?? 60,
  };
  const changed =
    value.defaultNode !== savedNode || value.interval !== preferences?.interval;
  return (
    <section className="preferences">
      <div className="console-panel settings-panel">
        <h2 id="settings-title" tabIndex={-1}>
          Workspace preferences
        </h2>
        {!preferences ? (
          <>
            <p>Couldn’t load your preferences.</p>
            <button disabled={busy} onClick={() => update()}>
              Try again
            </button>
          </>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (changed && !busy) update(value);
            }}
          >
            <div className="pref-row">
              <div className="pref-head">
                <Icon name="server" />
                <label htmlFor="default-node">Default node</label>
              </div>
              <p id="node-help">
                {nodes.length
                  ? "Opens on your next visit. Files, keys and backups are separate for each node."
                  : "Connect a node to choose a default."}
              </p>
              <select
                id="default-node"
                aria-describedby="node-help"
                disabled={busy || !nodes.length}
                value={value.defaultNode ?? ""}
                onChange={(e) =>
                  setDraft({ ...value, defaultNode: e.target.value || null })
                }
              >
                {!nodes.length && <option value="">No connected nodes</option>}
                {nodes.map((node) => (
                  <option key={node.id} value={node.id}>
                    {node.name}
                  </option>
                ))}
              </select>
            </div>
            <fieldset className="pref-row" disabled={busy}>
              <legend>
                <span className="pref-head">
                  <Icon name="activity" />
                  Health checks
                </span>
              </legend>
              <p>
                Check the selected node while this tab is visible. Manual checks
                are always available.
              </p>
              <div className="intervals">
                {[60, 300, 0].map((interval, i) => (
                  <label key={interval}>
                    <input
                      type="radio"
                      name="interval"
                      checked={value.interval === interval}
                      onChange={() => setDraft({ ...value, interval })}
                    />
                    <span>{["1 minute", "5 minutes", "Manual"][i]}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="setting-actions">
              <small role="status">
                {changed ? "Unsaved changes" : "Up to date"}
              </small>
              <div className="row-buttons">
                <button className="ink-button" disabled={busy || !changed}>
                  Save changes
                </button>
                {changed && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setDraft(null)}
                  >
                    Discard
                  </button>
                )}
              </div>
            </div>
          </form>
        )}
      </div>
      <aside className="stack">
        <section className="console-panel identity-block stack">
          <div className="pref-head">
            {user.image ? (
              <img
                src={user.image}
                referrerPolicy="no-referrer"
                alt=""
                width="52"
                height="52"
              />
            ) : (
              <Icon name="shield" />
            )}
            <div>
              <h3>{user.name}</h3>
              <small>{user.email}</small>
            </div>
          </div>
          <p>
            Signed in with Google. Your workspace preferences follow this
            account.
          </p>
          <div className="row-buttons">
            <Link href="/privacy">Privacy policy</Link>
            <Link href="/terms">Terms of use</Link>
          </div>
        </section>
        <section className="console-panel shortcuts">
          <h3>Access &amp; recovery</h3>
          <button disabled={busy} onClick={() => open("API keys")}>
            <Icon name="key" />
            Review project keys
            <Icon name="arrow" />
          </button>
          <button disabled={busy} onClick={() => open("Backups")}>
            <Icon name="shield" />
            Backup schedule
            <Icon name="arrow" />
          </button>
          <small>
            Disconnecting your node does not revoke project keys or stop
            scheduled backups.
          </small>
        </section>
      </aside>
    </section>
  );
}
