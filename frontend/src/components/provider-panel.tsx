import { useDeferredValue, useEffect, useMemo, useState } from "react";
import type { Connection } from "./console-app";
import { ConsoleDialog, bytes } from "./console-dialog";
import { Icon } from "./icons";

type FileRow = {
  created?: number;
  cid: string;
  name: string;
  project: string;
  visibility: string;
  bytes: number | null;
};
type Key = {
  name: string;
  id: string;
  project: string;
  scope: string;
  expires: number;
};
type Grant = (scopes: string[]) => Promise<{ endpoint: string; token: string }>;
type Props = {
  project: string;
  setProject: (id: string) => void;
  launch: boolean;
  open: (name: string) => void;
  node: Connection;
  view: string;
  grant: Grant;
  notify: (text: string) => void;
  copy: (s: string) => void;
  log: (
    action: "file.uploaded" | "file.downloaded" | "pin.created" | "pin.removed",
    subject: string,
  ) => Promise<void>;
};
export function ProviderPanel({
  node,
  view,
  grant,
  copy,
  notify,
  log,
  project: selected,
  setProject: selectProject,
  launch,
  open,
}: Props) {
  const filesView = view === "Files";
  const [files, setFiles] = useState<FileRow[]>([]);
  const [keys, setKeys] = useState<Key[]>([]);
  const [busy, setBusy] = useState(true);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [secret, setSecret] = useState("");
  const [query, setQuery] = useState("");
  const [project, setProject] = useState(selected || "default");
  const [creating, setCreating] = useState(launch);
  const [sort, setSort] = useState("recent");
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState<{
    label: string;
    detail: string;
    action: () => Promise<void>;
  } | null>(null);
  const keyRows = keys.filter((k) => !selected || k.project === selected);
  const [known, setKnown] = useState<string[]>([]);
  const projects = useMemo(
    () => [
      ...new Set(
        [...files, ...keys]
          .map((i) => i.project)
          .concat("default", selected, ...known)
          .filter((p) => p && p !== "kubo"),
      ),
    ],
    [files, keys, selected, known],
  );
  function dismiss() {
    setCreating(false);
    setError("");
    setFile(null);
    setSecret("");
    setCopied(false);
  }
  const dialogStatus = (
    <>
      {busy && <p role="status">Waiting for the node…</p>}
      {error && (
        <p className="danger-text" role="alert">
          {error}
        </p>
      )}
    </>
  );
  const [filter, setFilter] = useState("all");
  const [visibility, setVisibility] = useState("public");
  const [file, setFile] = useState<File | null>(null);
  const [pin, setPin] = useState("");
  const [limit, setLimit] = useState(25);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(timer);
  }, [copied]);
  const base = node.endpoint;
  const gateway = base + "/ipfs/";
  async function request(
    path: string,
    scope: string,
    init: RequestInit = {},
    binary = false,
  ) {
    const access = await grant([scope]);
    if (access.endpoint !== base)
      throw Error("Node changed. Reload your workspace.");
    const res = await fetch(base + "/v2/" + path, {
      ...init,
      redirect: "error",
      cache: "no-store",
      signal: !init.method && !binary ? AbortSignal.timeout(30000) : undefined,
      credentials: "omit",
      headers: { Authorization: "Bearer " + access.token, ...init.headers },
    });
    if (!res.ok) {
      if (res.status === 404 && !init.method)
        throw Error(
          "Update the OrbitCID agent on this server to use Files and API keys.",
        );
      throw Error(
        (await res.json().catch(() => null))?.error ||
          "Request failed (" + res.status + ")",
      );
    }
    return binary ? res.blob() : res.json();
  }
  async function load() {
    const result = filesView ? await request("files", "read") : await request("keys", "keys");
    setKnown(result.projects ?? []);
    if (filesView) {
      setFiles(result.files.filter((f: FileRow) => f.visibility !== "external"));
    } else setKeys(result.keys);
    setReady(true);
  }
  async function run(action: () => Promise<void>) {
    setError("");
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setError(
        e instanceof TypeError
          ? "Could not reach your node. Check HTTPS and the agent."
          : e instanceof Error
            ? e.message
            : "Request failed",
      );
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void run(load);
  }, []);
  const search = useDeferredValue(query.trim().toLowerCase());
  const ordered = useMemo(
    () =>
      sort === "recent"
        ? files
        : [...files].sort((a, b) =>
            sort === "name"
              ? a.name.localeCompare(b.name)
              : (b.bytes ?? -1) - (a.bytes ?? -1),
          ),
    [files, sort],
  );
  const matches = useMemo(
    () =>
      ordered.filter(
        (f) =>
          (!selected || f.project === selected) &&
          (filter === "all" || filter === f.visibility) &&
          [f.cid, f.name, f.project].some((s) =>
            s.toLowerCase().includes(search),
          ),
      ),
    [ordered, selected, filter, search],
  );
  const projectInput = (
    <label>
      Project ID
      <select value={project} disabled={busy || projects.length === 1}
        onChange={(e) => setProject(e.target.value)}>
        {projects.map((p) => <option key={p}>{p}</option>)}
      </select>
    </label>
  );
  const logAction = async (...args: Parameters<typeof log>) => {
    await log(...args).catch(() =>
      setError("Action succeeded but activity could not be recorded."),
    );
  };
  return (
    <section className="provider">
      <header className="library-tools">
        <label>
          Project
          <select
            value={selected}
            disabled={busy}
            onChange={(e) => {
              selectProject(e.target.value);
              setProject(e.target.value || "default");
              setQuery("");
              setLimit(25);
              setFilter("all");
            }}
          >
            <option value="">All projects</option>
            {projects.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>
        <div className="row-buttons">
          {selected && (
            <button
              disabled={busy}
              onClick={() => open(filesView ? "API keys" : "Files")}
            >
              {filesView ? "Manage keys" : "View files"}
            </button>
          )}
          <button disabled={busy} onClick={() => run(load)}>
            Refresh
          </button>
          {ready && (
            <button
              className="ink-button"
              disabled={busy}
              onClick={() => {
                setProject(selected || "default");
                setError("");
                setCreating(true);
              }}
            >
              <Icon name={filesView ? "upload" : "key"} size={17} />
              {filesView ? "Upload file" : "New key"}
            </button>
          )}
        </div>
      </header>
      {confirming && (
        <ConsoleDialog
          title={confirming.label + "?"}
          locked={busy}
          close={() => setConfirming(null)}
        >
          <div className="stack">
            <p>{confirming.detail}</p>
            <div className="row-buttons">
              <button disabled={busy} onClick={() => setConfirming(null)}>
                Cancel
              </button>
              <button
                disabled={busy}
                className="danger-action"
                onClick={() => {
                  setConfirming(null);
                  void run(confirming.action);
                }}
              >
                {confirming.label}
              </button>
            </div>
          </div>
        </ConsoleDialog>
      )}
      {error && (
        <p className="notice danger-text" role="alert">
          {error}
        </p>
      )}
      {!ready && error && (
        <details className="console-panel">
          <summary>Update an existing agent</summary>
          <p>
            After updating your repository, run in infra/node. Keep the original
            volumes and pairing.
          </p>
          <code>
            docker compose --env-file ../../backend/.env up -d --build agent
          </code>
        </details>
      )}
      {busy && !creating && <p role="status">Waiting for the node…</p>}
      {ready && filesView && (
        <div className="file-library">
          {creating && (
            <ConsoleDialog title="Upload & pin" close={dismiss} locked={busy}>
              <form
                className="console-panel stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!file) return;
                  const form = e.currentTarget;
                  void run(async () => {
                    const result = await request(
                      "files?" +
                        new URLSearchParams({
                          project,
                          visibility,
                          name: file.name,
                        }),
                      "write",
                      {
                        method: "PUT",
                        body: file,
                        headers: { "Content-Type": "application/octet-stream" },
                      },
                    );
                    form.reset();
                    setFile(null);
                    selectProject(project);
                    setCreating(false);
                    setQuery("");
                    setFilter("all");
                    notify("File pinned.");
                    await Promise.all([
                      logAction("file.uploaded", result.cid),
                      load(),
                    ]);
                  });
                }}
              >
                {dialogStatus}
                {projectInput}
                <label className="file-drop">
                  <input
                    aria-label="Choose a file"
                    required
                    type="file"
                    disabled={busy}
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                  />
                  <Icon name="database" size={26} />
                  <strong>{file?.name || "Choose or drop a file"}</strong>
                  <small>
                    {file
                      ? file.size.toLocaleString() + " bytes"
                      : "Direct to your node"}
                  </small>
                </label>
                <div className="choice">
                  {["public", "private"].map((v) => (
                    <button
                      key={v}
                      type="button"
                      disabled={busy}
                      aria-pressed={visibility === v}
                      onClick={() => setVisibility(v)}
                    >
                      <Icon
                        name={v === "public" ? "globe" : "lock"}
                        size={17}
                      />
                      {v}
                    </button>
                  ))}
                </div>
                <small>
                  {visibility === "public"
                    ? "Anyone with the CID can read this file. Unpinning cannot recall copies."
                    : "Encrypted on your node before IPFS. Keep your pairing key safe. Limit: 16 MiB."}
                </small>
                {visibility === "private" && file && file.size > 16777216 && (
                  <strong role="alert">Choose a file up to 16 MiB.</strong>
                )}
                <button
                  className="ink-button"
                  disabled={
                    busy ||
                    !file ||
                    (visibility === "private" && file.size > 16777216)
                  }
                >
                  Upload {visibility} file <Icon name="arrow" />
                </button>
              </form>
            </ConsoleDialog>
          )}
          <section className="console-panel stack">
            <div className="panel-head">
              <h3>Pinned files · {matches.length}</h3>
            </div>
            <details>
              <summary>Pin an existing public CID</summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(async () => {
                    const result = await request(
                      "files?project=" +
                        encodeURIComponent(selected || "default"),
                      "pin",
                      { method: "POST", body: JSON.stringify({ cid: pin }) },
                    );
                    setPin("");
                    notify("CID pinned.");
                    await Promise.all([
                      logAction("pin.created", result.cid),
                      load(),
                    ]);
                  });
                }}
              >
                <small>
                  Pin to {selected || "default"}. Existing public data cannot be
                  made private.
                </small>
                <div className="pin-input">
                  <input
                    required
                    value={pin}
                    aria-label="Content ID"
                    placeholder="Paste CID"
                    onChange={(e) => setPin(e.target.value.trim())}
                  />
                  <button disabled={busy}>Pin</button>
                </div>
              </form>
            </details>
            <div className="filters">
              <input
                type="search"
                aria-label="Search files"
                placeholder="Name, project or CID"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setLimit(25);
                }}
              />
              <select
                aria-label="Visibility"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="all">All pins</option>
                <option value="public">Public</option>
                <option value="private">Private</option>
              </select>
              <select
                aria-label="Sort files"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option value="recent">Newest first</option>
                <option value="name">Name A–Z</option>
                <option value="size">Largest first</option>
              </select>
            </div>
            {!matches.length && (
              <div className="empty-state">
                {files.length
                  ? "No pins match this search."
                  : "Upload a file or pin a public CID to get started."}
              </div>
            )}
            {matches.slice(0, limit).map((f) => (
              <article className="file-row" key={f.cid + ":" + f.project}>
                <Icon name={f.visibility === "private" ? "lock" : "file"} />
                <div className="file-info">
                  <strong>{f.name}</strong>{" "}
                  <span className={"tag " + f.visibility}>
                    {f.visibility}
                  </span>
                  <small>
                    {f.project}
                    {f.bytes != null ? " · " + bytes(f.bytes) : ""}
                  </small>
                  <code>{f.cid}</code>
                  {f.created && (
                    <small>{new Date(f.created).toLocaleString()}</small>
                  )}
                </div>
                <div className="row-buttons">
                  <button onClick={() => copy(f.cid)}>Copy CID</button>
                  {f.visibility === "public" && (
                    <>
                      <button onClick={() => copy(gateway + f.cid)}>
                        Copy link
                      </button>
                      <a className="download-action" href={gateway + f.cid + "?download=1"} rel="noreferrer">
                        <Icon name="download" size={16} />
                        Download
                      </a>
                    </>
                  )}
                  {f.visibility === "private" && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          const blob = await request(
                            "files/" + f.cid + "?project=" + f.project,
                            "read",
                            {},
                            true,
                          );
                          const link = document.createElement("a");
                          link.href = URL.createObjectURL(blob);
                          link.download = f.name;
                          link.click();
                          setTimeout(
                            () => URL.revokeObjectURL(link.href),
                            60000,
                          );
                          await logAction("file.downloaded", f.cid);
                        })
                      }
                    >
                      <Icon name="download" size={16} /> Download
                    </button>
                  )}
                  <button
                    className="danger-text"
                    disabled={busy}
                    onClick={() => {
                      setConfirming({
                        label: "Unpin file",
                        detail:
                          f.name +
                          " · " +
                          (f.project || "Kubo") +
                          " on " +
                          node.name +
                          ". Unreferenced data may be garbage collected. Copies on other peers will remain.",
                        action: async () => {
                          await request(
                            "files/" +
                              f.cid +
                              "?" +
                              "project=" + f.project,
                            "pin",
                            { method: "DELETE" },
                          );
                          await Promise.all([
                            logAction("pin.removed", f.cid),
                            load(),
                          ]);
                        },
                      });
                    }}
                  >
                    Unpin
                  </button>
                </div>
              </article>
            ))}
            {matches.length > limit && (
              <button onClick={() => setLimit(limit + 25)}>Show more</button>
            )}
          </section>
        </div>
      )}
      {ready && !filesView && (
        <>
          <div className="developer">
            {creating && (
              <ConsoleDialog
                title={secret ? "Key created" : "Create an API key"}
                close={dismiss}
                locked={busy}
              >
                {" "}
                {dialogStatus}{" "}
                {!secret && (
                  <form
                    className="console-panel stack"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const data = new FormData(e.currentTarget);
                      void run(async () => {
                        const result = await request("keys", "keys", {
                          method: "POST",
                          body: JSON.stringify({
                            project,
                            name: data.get("name"),
                            days: Number(data.get("days") ?? -1),
                            scope: data.get("scope"),
                          }),
                        });
                        selectProject(project);
                        setSecret(result.token);
                        await load();
                      });
                    }}
                  >
                    {projectInput}
                    <small>
                      Keys can read private files in this project. All also allows
                      uploads, pins and unpins. Lifetime keys work until revoked.
                    </small>
                    <label>
                      Key name
                      <input
                        name="name"
                        placeholder="Production server"
                        maxLength={60}
                        required
                      />
                    </label>
                    <label>
                      Permissions
                      <select name="scope" defaultValue="manage">
                        <option value="read">Read only</option>
                        <option value="upload">Read &amp; upload</option>
                        <option value="manage">
                          All permissions
                        </option>
                      </select>
                    </label>
                    <label>
                      Expires in
                      <select name="days" defaultValue="0">
                        <option value="0">Lifetime · until revoked</option>
                        {[7, 30, 90, 365].map((d) => (
                          <option key={d} value={d}>
                            {d} days
                          </option>
                        ))}
                      </select>
                    </label>
                    <button className="ink-button" disabled={busy || !!secret}>
                      Create key <Icon name="arrow" />
                    </button>
                  </form>
                )}{" "}
                {secret && (
                  <div className="claim-box" role="status">
                    <strong>Save this key now</strong>
                    <small>Shown once. Keep it on your server.</small>
                    <code>{secret}</code>
                    <div className="row-buttons">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(secret);
                            setCopied(true);
                          } catch {
                            setError("Select and copy your key manually.");
                          }
                        }}
                      >
                        {copied ? "Copied" : "Copy key"}
                      </button>
                      <button type="button" onClick={dismiss}>
                        Done
                      </button>
                    </div>
                  </div>
                )}
              </ConsoleDialog>
            )}
            <div className="developer-columns">
              <section className="console-panel stack">
                <h3>Gateway</h3>
                <small>Public gateway · append a published file CID</small>
                <div className="endpoint">
                  <code>{gateway}</code>
                  <button onClick={() => copy(gateway)}>Copy URL</button>
                </div>
                <small>Files endpoint · requires a project API key</small>
                <div className="endpoint">
                  <code>{base}/v2/files</code>
                  <button onClick={() => copy(base + "/v2/files")}>
                    Copy endpoint
                  </button>
                </div>

                <details>
                  <summary>Integration examples</summary>
                  <p>
                    Set ORBITCID_KEY on your server. Never place it in browser
                    code.
                  </p>
                  {[
                    "",
                    " -T ./photo.jpg",
                    " -T ./document.pdf",
                    " -X DELETE",
                  ].map((opt, i) => {
                    const cmd =
                      'curl --fail-with-body -H "Authorization: Bearer $ORBITCID_KEY"' +
                      opt +
                      ' "' +
                      base +
                      "/v2/files" +
                      [
                        "",
                        "?name=photo.jpg",
                        "?visibility=private&name=document.pdf",
                        "/REPLACE_CID",
                      ][i] +
                      '"';
                    return (
                      <div key={i}>
                        <small>
                          {
                            [
                              "List",
                              "Upload public",
                              "Upload private",
                              "Unpin",
                            ][i]
                          }
                        </small>
                        <div className="command">
                          <code>{cmd}</code>
                          <button onClick={() => copy(cmd)}>Copy</button>
                        </div>
                      </div>
                    );
                  })}
                </details>
              </section>
              <section className="console-panel stack">
                <h3>Project keys · {keyRows.length}</h3>
                {!keyRows.length && (
                  <p>
                    No keys yet. Create a separate key for each integration.
                  </p>
                )}
                {keyRows.map((k) => (
                  <div key={k.id} className="file-row">
                    <strong>{k.name}</strong>{" "}
                    <span className="tag">{k.project}</span>
                    <small>
                      {k.scope} ·{" "}
                      {k.expires === 0 ? "Lifetime" :
                        (k.expires <= Date.now() ? "Expired " : "Expires ") + new Date(k.expires).toLocaleDateString()}
                    </small>
                    <button
                      disabled={busy}
                      onClick={() => {
                        setConfirming({
                          label: "Revoke key",
                          detail:
                            k.name +
                            " · " +
                            k.project +
                            ". Requests using this key will stop working immediately.",
                          action: async () => {
                            await request("keys?id=" + k.id, "keys", {
                              method: "DELETE",
                            });
                            setSecret("");
                            await load();
                          },
                        });
                      }}
                    >
                      Revoke
                    </button>
                  </div>
                ))}
              </section>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
