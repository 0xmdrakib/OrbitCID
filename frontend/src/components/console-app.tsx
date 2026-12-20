"use client";

import {
  FormEvent,
  useCallback,
  useEffect,
  useEffectEvent,
  useState,
} from "react";
import { SettingsPanel, type Preferences } from "./settings-panel";
import { authClient } from "@/lib/auth-client";
import { GoogleButton } from "./site-header";
import { BrandMark } from "./brand-mark";
import { Icon } from "./icons";

import { NodeSetup, type Claim } from "./node-pair";
import { ConsoleDialog } from "./console-dialog";
import { ProviderPanel } from "./provider-panel";
import { NodeOverview } from "./node-overview";

export interface Connection {
  id: string;
  name: string;
  endpoint: string;
  key_fingerprint: string;
  state: string;
  last_seen_at: string | null;
  created_at: string;
}
interface Activity {
  id: string;
  action: string;
  subject: string | null;
  connection_id: string | null;
  created_at: string;
}

interface BackupStatus {
  enabled?: boolean;
  configured: boolean;
  provider: string;
  bucket?: string;
  prefix?: string;
  retentionDays?: number;
  accountHint?: string;
  state: string;
  lastStartedAt?: string | null;
  lastCompletedAt?: string | null;
  lastError?: string | null;
  accepted?: boolean;
}
export interface NodeHealth {
  summary?: import("./node-pulse").Summary | null;
  state: "checking" | "online" | "offline";
  repoBytes?: number;
  repoLimit?: number;
  peers?: number;
  peerId?: string;
  checkedAt?: string;
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
    credentials: "same-origin",
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(
      body?.error?.message || `Request failed (${response.status})`,
    );
  return body as T;
}

export function ConsoleApp() {
  const { data, isPending } = authClient.useSession();
  if (isPending)
    return (
      <main className="console-loading" role="status">
        Opening workspace…
      </main>
    );
  if (!data?.user)
    return (
      <main className="sign-in-panel">
        <BrandMark size={64} />
        <p className="eyebrow">OrbitCID console</p>
        <h1>
          Welcome <em>back.</em>
        </h1>
        <p>Sign in to connect a node or return to your files.</p>
        <GoogleButton />
      </main>
    );
  return <Workspace key={data.user.id} user={data.user} />;
}

function Workspace({ user }: { user: { name: string } }) {
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [newProject, setNewProject] = useState(false);
  const [launch, setLaunch] = useState(false);
  const [view, setView] = useState("Overview");
  const [loading, setLoading] = useState(true);
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      notify("Copied to clipboard.");
    } catch {
      setNotice("Clipboard unavailable. Select the text to copy it manually.");
    }
  }

  const [connections, setConnections] = useState<Connection[]>([]);
  const [nodeHealth, setNodeHealth] = useState<Record<string, NodeHealth>>({});
  const [activity, setActivity] = useState<Activity[]>([]);
  const [technical, setTechnical] = useState(false);
  const [label, setLabel] = useState("");
  const [claim, setClaim] = useState<Claim | null>(null);
  const [toast, setToast] = useState<{text:string} | null>(null);
  function notify(text:string) { setToast({text}); }
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(timer);
  }, [toast]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [activeConnectionId, setActiveConnectionId] = useState("");
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [editing, setEditing] = useState(false);
  const [backupStatus, setBackupStatus] = useState<BackupStatus | null>(null);
  const [r2AccountId, setR2AccountId] = useState("");
  const [r2AccessKeyId, setR2AccessKeyId] = useState("");
  const [r2SecretAccessKey, setR2SecretAccessKey] = useState("");
  const [r2Bucket, setR2Bucket] = useState("");
  const [r2Prefix, setR2Prefix] = useState("orbitcid");
  const [r2RetentionDays, setR2RetentionDays] = useState(30);

  const refresh = useCallback(async (initial = false) => {
    const connectionData = await api<{
      connections: Connection[];
      settings: Preferences;
    }>("/api/connections");
    const settings = initial ? connectionData.settings : null;
    if (settings) setPreferences(settings);
    setConnections(
      connectionData.connections.filter((item) => item.state === "active"),
    );

    setTechnical(false);
    setActiveConnectionId((current) =>
      connectionData.connections.some(
        (item) => item.id === current && item.state === "active",
      )
        ? current
        : connectionData.connections.find(
            (item) =>
              item.state === "active" && item.id === settings?.defaultNode,
          )?.id ||
          connectionData.connections.find((item) => item.state === "active")
            ?.id ||
          "",
    );
  }, []);
  useEffect(() => {
    void refresh(true)
      .catch((error) => setNotice(error.message))
      .finally(() => setLoading(false));
  }, [refresh]);

  useEffect(() => {
    setEditing(false);
    setBackupStatus(null);
    setR2AccountId("");
    setR2AccessKeyId("");
    setR2SecretAccessKey("");
    setR2Bucket("");
    setR2Prefix("orbitcid");
    setR2RetentionDays(30);
  }, [activeConnectionId]);

  const [pairedId, setPairedId] = useState("");
  const paired = useCallback(
    (id: string | null) => {
      setClaim(null);
      if (!id) {
        setNotice(
          "Pairing code expired or cancelled. Create a new code to continue.",
        );
        return;
      }
      setBusy(true);
      setPairedId(id);
      setLabel("");
      setView("Overview");
      setNotice("");
      void refresh()
        .then(() => setActiveConnectionId(id))
        .catch(() => setNotice("Paired. Reload this page to see the node."))
        .finally(() => setBusy(false));
    },
    [refresh],
  );

  async function cancelClaim() {
    if (!claim) return;
    setBusy(true);
    try {
      await api("/api/pairing-claims/" + claim.id, { method: "DELETE" });
      setClaim(null);
      setNotice("Pairing code cancelled.");
    } catch {
      setNotice("Could not cancel this code. Check the connection status.");
    } finally {
      setBusy(false);
    }
  }

  const probeConnection = useCallback(
    async (connection: Connection, overview = false) => {
      setNodeHealth((current) => ({
        ...current,
        [connection.id]: { ...current[connection.id], state: "checking" },
      }));
      try {
        const grant = await api<{ token: string; endpoint: string }>(
          "/api/backend/grant",
          {
            method: "POST",
            body: JSON.stringify({
              connectionId: connection.id,
              scopes: overview ? ["read", "overview"] : ["read"],
            }),
          },
        );
        if (connection.endpoint !== grant.endpoint)
          throw Error("Node changed. Reload your workspace.");
        const summary = overview
          ? fetch(grant.endpoint + "/v2/summary", {
              redirect: "error",
              credentials: "omit",
              cache: "no-store",
              headers: { Authorization: "Bearer " + grant.token },
              signal: AbortSignal.timeout(10000),
            })
              .then((res) => (res.ok ? res.json() : null))
              .catch(() => null)
          : undefined;
        const response = await fetch(`${grant.endpoint}/v1/tenant/health`, {
          redirect: "error",
          credentials: "omit",
          headers: { Authorization: `Bearer ${grant.token}` },
          signal: AbortSignal.timeout(12_000),
        });
        if (!response.ok)
          throw new Error(`Backend returned ${response.status}`);
        const result = (await response.json()) as NodeHealth;
        const health: NodeHealth = {
          state: "online",
          repoBytes: result.repoBytes,
          repoLimit: result.repoLimit,
          peers: result.peers ?? 0,
          peerId: result.peerId,
          checkedAt: new Date().toISOString(),
        };
        setNodeHealth((current) => ({ ...current, [connection.id]: health }));
        if (summary)
          void summary.then((result) =>
            setNodeHealth((current) =>
              current[connection.id] === health
                ? {
                    ...current,
                    [connection.id]: { ...health, summary: result },
                  }
                : current,
            ),
          );
        return health;
      } catch (error) {
        const health: NodeHealth = {
          state: "offline",
          checkedAt: new Date().toISOString(),
        };
        setNodeHealth((current) => ({ ...current, [connection.id]: health }));
        throw error;
      }
    },
    [],
  );

  useEffect(() => {
    const active = connections.filter(
      (connection) => connection.state === "active",
    );
    if (!active.length) return;
    const checkActive = () => {
      const node = active.find((c) => c.id === activeConnectionId);
      if (node) void probeConnection(node, true).catch(() => undefined);
    };
    checkActive();
    if (preferences?.interval === 0) return;
    const timer = window.setInterval(
      () => {
        if (!document.hidden) checkActive();
      },
      (preferences?.interval ?? 60) * 1000,
    );
    return () => window.clearInterval(timer);
  }, [connections, activeConnectionId, probeConnection, preferences?.interval]);

  async function createClaim(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      setClaim(
        await api<Claim>("/api/pairing-claims", {
          method: "POST",
          body: JSON.stringify({ label }),
        }),
      );
      setLabel(label.trim());
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not create pairing code",
      );
    } finally {
      setBusy(false);
    }
  }
  async function testConnection(connection: Connection) {
    setBusy(true);
    setNotice("");
    try {
      await probeConnection(connection, true);
      notify("IPFS online.");
      await fetch("/api/activity", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "backend.checked",
          subject: connection.name,
          connectionId: connection.id,
        }),
      });
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Backend health check failed",
      );
    } finally {
      setBusy(false);
    }
  }
  async function revoke(connection: Connection) {
    if (
      !window.confirm(
        `Revoke ${connection.name}? Dashboard grants expire within five minutes. Revoke project keys and pause backups separately before disconnecting.`,
      )
    )
      return;
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`/api/connections/${connection.id}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      if (!response.ok)
        throw new Error(`Could not revoke backend (${response.status})`);
      setNodeHealth((current) => {
        const next = { ...current };
        delete next[connection.id];
        return next;
      });
      await refresh();
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not revoke backend",
      );
    } finally {
      setBusy(false);
    }
  }

  const activeConnection = connections.find(
    (connection) =>
      connection.id === activeConnectionId && connection.state === "active",
  );
  async function grant(scopes: string[]) {
    if (!activeConnection) throw new Error("Select an active backend first");
    return api<{ token: string; endpoint: string }>("/api/backend/grant", {
      method: "POST",
      body: JSON.stringify({ connectionId: activeConnection.id, scopes }),
    });
  }
  async function saveActivity(
    action:
      | "file.downloaded"
      | "file.uploaded"
      | "pin.created"
      | "pin.removed"
      | "backup.configured"
      | "backup.removed"
      | "backup.started",
    subject: string,
    metadata: Record<string, string | number | boolean | null> = {},
  ) {
    if (!activeConnection) return;
    await api("/api/activity", {
      method: "POST",
      body: JSON.stringify({
        action,
        subject,
        connectionId: activeConnection.id,
        metadata,
      }),
    });
  }
  async function backupRequest(path = "/v1/backup/r2", init?: RequestInit) {
    const access = await grant(["backup"]);
    if (access.endpoint !== activeConnection?.endpoint)
      throw Error("Node changed. Reopen Backups.");
    const response = await fetch(`${access.endpoint}${path}`, {
      ...init,
      redirect: "error",
      credentials: "omit",
      headers: {
        Authorization: `Bearer ${access.token}`,
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
    });
    const body = (await response.json().catch(() => ({}))) as BackupStatus & {
      error?: string;
    };
    if (!response.ok)
      throw new Error(body.error || `Backend returned ${response.status}`);
    return body;
  }
  const [checkingBackup, setCheckingBackup] = useState(false);
  const [backupCheck, setBackupCheck] = useState(0);
  async function configureBackup(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const status = await backupRequest("/v1/backup/r2", {
        method: "PUT",
        body: JSON.stringify({
          enabled: true,
          accountId: r2AccountId,
          accessKeyId: r2AccessKeyId,
          secretAccessKey: r2SecretAccessKey,
          bucket: r2Bucket,
          prefix: r2Prefix,
          retentionDays: r2RetentionDays,
        }),
      });
      setBackupStatus(status);
      setEditing(false);
      setR2SecretAccessKey("");
      setR2AccessKeyId("");
      setR2AccountId("");
      await saveActivity("backup.configured", r2Bucket, {
        provider: "cloudflare-r2",
        prefix: r2Prefix,
      });
      setNotice(
        "R2 backup configured on this backend. The secret was not stored by the control service.",
      );
      await refresh();
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not configure R2 backup",
      );
    } finally {
      setBusy(false);
    }
  }
  async function runBackup() {
    setBusy(true);
    setNotice("");
    try {
      const status = await backupRequest("/v1/backup/r2/run", {
        method: "POST",
      });
      setBackupStatus(status);
      await saveActivity("backup.started", status.bucket || "R2 backup");
      setNotice("Encrypted offsite backup started on your backend.");
      await refresh();
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not start backup",
      );
    } finally {
      setBusy(false);
    }
  }
  async function removeBackup() {
    if (
      !window.confirm(
        "Remove this backend's saved R2 backup configuration? Existing R2 snapshots will not be deleted.",
      )
    )
      return;
    setBusy(true);
    setNotice("");
    try {
      const previousBucket = backupStatus?.bucket || "R2 backup";
      setBackupStatus(
        await backupRequest("/v1/backup/r2", { method: "DELETE" }),
      );
      await saveActivity("backup.removed", previousBucket);
      setNotice(
        "R2 backup configuration removed. Existing snapshots remain in your bucket.",
      );
      await refresh();
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not remove backup configuration",
      );
    } finally {
      setBusy(false);
    }
  }

  async function loadActivity(includeGrants: boolean) {
    setBusy(true);
    setNotice("");
    try {
      const data = await api<{ activity: Activity[] }>(
        includeGrants ? "/api/activity" : "/api/activity?view=actions",
      );
      setTechnical(includeGrants);
      setActivity(data.activity);
    } catch {
      setNotice("Could not refresh activity. Try again.");
    } finally {
      setBusy(false);
    }
  }
  const project = selected[activeConnectionId] || "";
  function setProject(id: string) {
    setSelected((current) => ({ ...current, [activeConnectionId]: id }));
  }
  function locate(id: string, destination: string, create = false) {
    setProject(id);
    open(destination);
    setLaunch(create);
  }
  function open(name: string) {
    if (name === "New project") {
      setNewProject(true);
      return;
    }
    setLaunch(false);
    window.scrollTo(0, 0);
    if (view !== name) {
      setEditing(false);
      setR2SecretAccessKey("");
      setR2AccessKeyId("");
      setR2AccountId("");
    }
    setToast(null);
    setView(name);
    setNotice("");
    if (name === "Overview" && activeConnection)
      void probeConnection(activeConnection, true).catch(() => undefined);
    if (name === "Activity") void loadActivity(technical);
    if (name === "Settings" && !preferences) void updateSettings();
  }
  const readStatus = useEffectEvent(async (signal: AbortSignal) => {
    setCheckingBackup(true);
    try {
      const result = await backupRequest("/v1/backup/r2", { signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) });
      if (!signal.aborted) setBackupStatus(result);
    } catch {
      if (!signal.aborted)
        setNotice(
          "Could not reach the backup service. Check your agent and retry.",
        );
    } finally {
      if (!signal.aborted) setCheckingBackup(false);
    }
  });
  useEffect(() => {
    if (view !== "Backups" || !activeConnectionId || busy || editing) return;
    const controller = new AbortController();
    let poll: number;
    async function refreshBackup(initial = false) {
      if (initial || !document.hidden) await readStatus(controller.signal);
      if (!controller.signal.aborted)
        poll = window.setTimeout(refreshBackup, backupStatus?.state === "running" ? 8000 : 60000);
    }
    void refreshBackup(true);
    return () => {
      controller.abort();
      setCheckingBackup(false);
      window.clearTimeout(poll);
    };
  }, [view, activeConnectionId, busy, editing, backupStatus?.state, backupCheck]);
  async function toggleSchedule() {
    setBusy(true);
    try {
      setBackupStatus(
        await backupRequest("/v1/backup/r2/schedule", {
          method: "POST",
          body: JSON.stringify({ enabled: !backupStatus?.enabled }),
        }),
      );
    } catch {
      setNotice("Schedule not updated. Update the agent and retry.");
    } finally {
      setBusy(false);
    }
  }
  const showSettings = useEffectEvent(() => {
    if (busy) {
      setNotice("Please wait for the current action to finish.");
      return;
    }
    open("Settings");
    requestAnimationFrame(() =>
      document.getElementById("settings-title")?.focus(),
    );
  });
  useEffect(() => {
    const handler = () => showSettings();
    window.addEventListener("orbitcid:settings", handler);
    return () => window.removeEventListener("orbitcid:settings", handler);
  }, []);
  async function updateSettings(value?: Preferences) {
    setBusy(true);
    setNotice("");
    try {
      setPreferences(
        await api<Preferences>(
          "/api/settings",
          value ? { method: "PUT", body: JSON.stringify(value) } : undefined,
        ),
      );
      if (value) setNotice("Settings saved.");
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not update settings.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="console-main">
      {newProject && activeConnection && (
        <ConsoleDialog
          title="Start a project"
          close={() => setNewProject(false)}
        >
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              setNewProject(false);
              locate(String(data.get("id")), String(data.get("view")), true);
            }}
          >
            <p>
              On {activeConnection.name}, projects are created with the first
              file or key. Reusing a project ID shares access with its existing
              keys.
            </p>
            <label>
              Project ID
              <input
                autoFocus
                required
                pattern="(?!kubo$)[a-z0-9][a-z0-9_\-]{0,47}"
                name="id"
                maxLength={48}
                placeholder="studio-assets"
                title="Use lowercase letters, numbers, underscores or hyphens. kubo is reserved."
              />
            </label>
            <label>
              First step
              <select name="view">
                <option value="Files">Upload a file</option>
                <option value="API keys">Create an API key</option>
              </select>
            </label>
            <button className="ink-button">
              Continue <Icon name="arrow" />
            </button>
          </form>
        </ConsoleDialog>
      )}

      <div className="workspace-title">
        <div>
          <p className="eyebrow">{user.name || "My workspace"}</p>
          <h1>{view === "Connect" ? "Connect a node" : view}</h1>
        </div>
        {view === "Connect" ? (
          <button disabled={busy} onClick={() => open("Overview")}>
            Back to overview
          </button>
        ) : (
          activeConnection &&
          view !== "Settings" && (
            <label>
              Active node
              <select
                disabled={busy}
                value={activeConnectionId}
                onChange={(event) => {
                  setNotice("");
                  setToast(null);
                  setLaunch(false);
                  setActiveConnectionId(event.target.value);
                }}
              >
                {connections.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          )
        )}
      </div>
      {view !== "Connect" && (
        <nav className="views" aria-label="Workspace">
          {[
            "Overview",
            "Files",
            "API keys",
            "Backups",
            "Activity",
            "Settings",
          ].map((name, i) => (
            <button
              key={name}
              disabled={busy || loading}
              aria-pressed={view === name}
              onClick={() => open(name)}
            >
              <Icon
                size={18}
                name={
                  (
                    [
                      "grid",
                      "file",
                      "key",
                      "shield",
                      "activity",
                      "settings",
                    ] as const
                  )[i]
                }
              />
              {name}
            </button>
          ))}
          {claim && (
            <button
              className="resume-pair"
              disabled={busy}
              onClick={() => open("Connect")}
            >
              Resume pairing
            </button>
          )}
        </nav>
      )}
      {busy && (
        <div className="progress" role="status">
          Working on your request…
        </div>
      )}
      {loading && <p role="status">Loading nodes…</p>}
      {!loading &&
        !activeConnection &&
        (view === "Files" || view === "API keys" || view === "Backups") && (
          <div className="console-panel empty-state">
            <Icon name="server" size={32} />
            <h2>Connect a node first</h2>
            <p>
              {view === "Files"
                ? "Upload and pin files on your own server."
                : view === "API keys"
                  ? "Create project keys and get your gateway URL."
                  : "Store encrypted copies of your node in an R2 bucket."}
            </p>
            <button className="ink-button" onClick={() => open("Connect")}>
              Set up a node <Icon name="arrow" />
            </button>
          </div>
        )}
      {toast && <div role="status" className="console-toast"><Icon name="check" size={16} />{toast.text}</div>}
      {notice && (
        <div className="notice" role="status">
          {notice}
          <button onClick={() => setNotice("")} aria-label="Dismiss">
            <Icon name="x" size={16} />
          </button>
        </div>
      )}
      {!loading && view === "Settings" && (
        <SettingsPanel
          user={user}
          open={open}
          nodes={connections}
          preferences={preferences}
          busy={busy}
          update={updateSettings}
        />
      )}
      {view === "Connect" && (
        <NodeSetup
          claim={claim}
          label={label}
          busy={busy}
          onLabel={setLabel}
          create={createClaim}
          cancel={cancelClaim}
          paired={paired}
          copy={copy}
        />
      )}
      {!loading && view === "Overview" && (
        <>
          {pairedId && (
            <div className="notice" role="status">
              <div>
                <strong>Node paired. Restart your agent.</strong>
                <p>
                  Run in infra/node on the paired server, then check its status.
                </p>
                <code>
                  docker compose --env-file ../../backend/.env restart agent
                </code>
              </div>
              <button
                aria-label="Dismiss pairing instructions"
                onClick={() => setPairedId("")}
              >
                <Icon name="x" />
              </button>
            </div>
          )}
          <NodeOverview
            locate={locate}
            connections={connections}
            active={activeConnection}
            health={nodeHealth}
            busy={busy}
            select={setActiveConnectionId}
            open={open}
            check={testConnection}
            revoke={revoke}
            copy={copy}
          />
        </>
      )}
      {activeConnection && (view === "Files" || view === "API keys") && (
        <ProviderPanel
          key={activeConnection.id + view}
          node={activeConnection}
          project={project}
          setProject={setProject}
          launch={launch}
          open={open}
          view={view}
          grant={grant}
          copy={copy}
          notify={notify}
          log={saveActivity}
        />
      )}
      {view === "Backups" && activeConnection && (
        <section className="console-panel backup-panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Encrypted backups</p>
              <h2>Cloudflare R2</h2>
              <p>
                Optional offsite copies for {activeConnection.name}. Credentials
                go directly to this node and are encrypted there.
              </p>
            </div>
            <button
              className="refresh-button"
              onClick={() => { setNotice(""); setBackupCheck(n => n + 1); }}
              disabled={busy || checkingBackup || editing}
            >
              {checkingBackup ? "Checking…" : "Check status"}
            </button>
          </div>
          {!backupStatus ? (
            <div role="status" className="backup-wait">
              {checkingBackup ? <><span className="backup-spinner" /> Checking backup settings…</> : "Use Check status to retry."}
            </div>
          ) : !backupStatus.configured && !editing ? (
            <div className="backup-off">
              <Icon name="shield" size={32} />
              <div>
                <h3>Backups are off</h3>
                <p>
                  Use a dedicated private bucket. Your first encrypted snapshot
                  starts within a minute, then the agent checks hourly while
                  running. Storage charges may apply.
                </p>
              </div>
              <button className="ink-button" onClick={() => setEditing(true)}>
                Set up R2
              </button>
            </div>
          ) : !editing ? (
            <div className="backup-summary">
              <div>
                <small>ENCRYPTED SNAPSHOTS</small>
                <strong>{backupStatus.bucket}</strong>
                <span>Retention · {backupStatus.retentionDays ?? 30} days</span>
                <code>
                  {backupStatus.prefix} · account {backupStatus.accountHint}
                </code>
              </div>
              <div>
                <small>
                  {backupStatus.enabled
                    ? "HOURLY SYNC ON"
                    : "AUTOMATIC SYNC OFF"}
                </small>
                <strong>{backupStatus.state.replaceAll("_", " ")}</strong>
                <span>
                  {backupStatus.lastCompletedAt
                    ? `Last successful snapshot ${new Date(backupStatus.lastCompletedAt).toLocaleString()}`
                    : "No completed backup yet"}
                </span>
              </div>
              {backupStatus.lastError && (
                <p className="backup-error">{backupStatus.lastError}</p>
              )}
              <div className="row-buttons">
                <button
                  className="ink-button"
                  onClick={() => void runBackup()}
                  disabled={busy || backupStatus.state === "running"}
                >
                  Run backup now
                </button>
                <button
                  className="danger-text"
                  onClick={() => void removeBackup()}
                  disabled={busy}
                >
                  Disconnect R2
                </button>
                <button
                  disabled={busy || backupStatus.state === "running"}
                  onClick={toggleSchedule}
                >
                  {backupStatus.enabled ? "Pause sync" : "Enable hourly sync"}
                </button>
                <button
                  disabled={busy || backupStatus.state === "running"}
                  onClick={() => {
                    setR2Bucket(backupStatus.bucket || "");
                    setR2Prefix(backupStatus.prefix || "orbitcid");
                    setR2RetentionDays(backupStatus.retentionDays || 30);
                    setEditing(true);
                  }}
                >
                  Edit connection
                </button>
              </div>
              <div className="access-note">
                <details>
                  <summary>Bucket privacy &amp; public access</summary>
                  <p>
                    Keep public access off for backups. To expose encrypted
                    objects, use a dedicated bucket and enable a custom domain
                    in Cloudflare. This applies to the whole bucket, not just
                    this prefix. OrbitCID cannot inspect access settings with an
                    object key.
                  </p>
                  <a
                    href="https://dash.cloudflare.com/?to=/:account/r2/overview"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Manage bucket access ↗
                  </a>
                </details>
              </div>
            </div>
          ) : (
            <form className="backup-form stack" onSubmit={configureBackup}>
              <h3>
                {backupStatus.configured
                  ? "Replace credentials"
                  : "Connect a private bucket"}
              </h3>
              <p>
                In Cloudflare R2, create a dedicated bucket and a token scoped
                to that bucket. Re-enter credentials when editing. Saving
                enables hourly backups.
              </p>
              <a
                href="https://developers.cloudflare.com/r2/api/tokens/"
                target="_blank"
                rel="noreferrer"
              >
                Find your R2 credentials ↗
              </a>
              <div className="backup-fields">
                <label>
                  Cloudflare account ID
                  <input
                    value={r2AccountId}
                    onChange={(event) =>
                      setR2AccountId(event.target.value.trim())
                    }
                    autoComplete="off"
                    pattern="[A-Fa-f0-9]{32}"
                    required
                  />
                </label>
                <label>
                  R2 bucket
                  <input
                    value={r2Bucket}
                    onChange={(event) => setR2Bucket(event.target.value.trim())}
                    autoComplete="off"
                    required
                  />
                </label>
                <label>
                  R2 access key ID
                  <input
                    value={r2AccessKeyId}
                    onChange={(event) =>
                      setR2AccessKeyId(event.target.value.trim())
                    }
                    autoComplete="off"
                    required
                  />
                </label>
                <label>
                  R2 secret access key
                  <input
                    type="password"
                    value={r2SecretAccessKey}
                    onChange={(event) =>
                      setR2SecretAccessKey(event.target.value)
                    }
                    autoComplete="new-password"
                    minLength={32}
                    required
                  />
                </label>
                <label>
                  Backup prefix
                  <input
                    value={r2Prefix}
                    onChange={(event) => setR2Prefix(event.target.value.trim())}
                    required
                  />
                </label>
                <label>
                  Keep snapshots (days)
                  <input
                    type="number"
                    min={1}
                    max={3650}
                    value={r2RetentionDays}
                    onChange={(event) =>
                      setR2RetentionDays(Number(event.target.value))
                    }
                    required
                  />
                </label>
              </div>
              <p>After each successful backup, the agent tries to delete R2 snapshot objects older than {r2RetentionDays || "the selected number of"} days. This never unpins files on your node. Pausing sync stops scheduled cleanup.</p>
              <div className="backup-consent">
                <Icon name="shield" />
                <p>
                  <strong>Least-privilege credentials only.</strong> Create an
                  R2 token limited to Object Read & Write for this one bucket.
                  OrbitCID never asks for your global API key.
                </p>
              </div>
              <button className="ink-button" disabled={busy}>
                Save &amp; enable backups <Icon name="arrow" />
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setEditing(false);
                  setR2AccessKeyId("");
                  setR2AccountId("");
                  setR2SecretAccessKey("");
                }}
              >
                Cancel
              </button>
            </form>
          )}
        </section>
      )}
      {view === "Activity" && (
        <section className="console-panel activity-panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">ACCOUNT ACTIVITY</p>
              <h2>Recent activity</h2>
            </div>
            <button
              disabled={busy}
              aria-pressed={technical}
              onClick={() => void loadActivity(!technical)}
            >
              {technical ? "Hide access grants" : "Include access grants"}
            </button>
          </div>
          {activity.length ? (
            <div className="activity-list">
              {activity.map((item) => (
                <div key={item.id}>
                  <i />
                  <strong>{item.action.replaceAll(".", " ")}</strong>
                  <span>
                    {item.subject || "—"}
                    <small style={{ display: "block" }}>
                      {
                        connections.find(
                          (node) => node.id === item.connection_id,
                        )?.name
                      }
                    </small>
                  </span>
                  <time>{new Date(item.created_at).toLocaleString()}</time>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state compact">
              <p>Your account activity will appear here.</p>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
