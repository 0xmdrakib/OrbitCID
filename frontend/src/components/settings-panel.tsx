import { useState } from "react";

export type Preferences = { defaultNode: string | null; interval: number };

export function SettingsPanel({
  nodes,
  preferences,
  busy,
  update,
}: {
  nodes: { id: string; name: string }[];
  preferences: Preferences | null;
  busy: boolean;
  update: (value?: Preferences) => void;
}) {
  const [draft, setDraft] = useState<Preferences | null>(null);
  const savedNode = nodes.some((n) => n.id === preferences?.defaultNode)
    ? preferences?.defaultNode
    : null;
  const value = draft ?? {
    defaultNode: savedNode ?? null,
    interval: preferences?.interval ?? 60,
  };
  const changed =
    value.defaultNode !== savedNode || value.interval !== preferences?.interval;
  return (
    <section className="console-panel settings-panel">
      <h2 id="settings-title" tabIndex={-1}>
        Workspace settings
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
          <div className="setting-row">
            <div>
              <label htmlFor="default-node">Default node</label>
              <p id="node-help">
                {nodes.length
                  ? "Used the next time you open the console. Your current selection won’t change."
                  : "Connect a node to choose a default."}
              </p>
            </div>
            <select
              id="default-node"
              aria-describedby="node-help"
              disabled={busy || !nodes.length}
              value={value.defaultNode ?? ""}
              onChange={(e) =>
                setDraft({ ...value, defaultNode: e.target.value || null })
              }
            >
              <option value="">Most recently paired</option>
              {nodes.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.name}
                </option>
              ))}
            </select>
          </div>
          <div className="setting-row">
            <div>
              <label htmlFor="check-interval">Automatic health checks</label>
              <p id="health-help">
                How often to check your nodes while the console is open. You can
                always use Check now.
              </p>
            </div>
            <select
              id="check-interval"
              aria-describedby="health-help"
              disabled={busy}
              value={value.interval}
              onChange={(e) =>
                setDraft({ ...value, interval: Number(e.target.value) })
              }
            >
              <option value={60}>Every minute</option>
              <option value={300}>Every 5 minutes</option>
              <option value={0}>No periodic checks</option>
            </select>
          </div>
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
        </form>
      )}
    </section>
  );
}
