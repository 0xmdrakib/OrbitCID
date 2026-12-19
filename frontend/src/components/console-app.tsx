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

interface Pin {
  cid: string;
  type: string;
}
interface BackupStatus {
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
  state: "checking" | "online" | "offline";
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
  const [view, setView] = useState("Overview");
  const [loading, setLoading] = useState(true);
  const [pinsLoaded, setPinsLoaded] = useState(false);
  const [uploadCid, setUploadCid] = useState("");
  const [fileKey, setFileKey] = useState(0);
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(30);
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice("Copied to clipboard.");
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
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [activeConnectionId, setActiveConnectionId] = useState("");
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [pins, setPins] = useState<Pin[]>([]);
  const [pinCid, setPinCid] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [backupStatus, setBackupStatus] = useState<BackupStatus | null>(null);
  const [r2AccountId, setR2AccountId] = useState("");
  const [r2AccessKeyId, setR2AccessKeyId] = useState("");
  const [r2SecretAccessKey, setR2SecretAccessKey] = useState("");
  const [r2Bucket, setR2Bucket] = useState("");
  const [r2Prefix, setR2Prefix] = useState("orbitcid");
  const [r2RetentionDays, setR2RetentionDays] = useState(30);

  const refresh = useCallback(async (initial = false) => {
    const [connectionData, activityData, settings] = await Promise.all([
      api<{ connections: Connection[] }>("/api/connections"),
      api<{ activity: Activity[] }>("/api/activity?view=actions"),
      initial ? api<Preferences>("/api/settings").catch(() => null) : null,
    ]);
    if (settings) setPreferences(settings);
    setConnections(
      connectionData.connections.filter((item) => item.state === "active"),
    );
    setActivity(activityData.activity);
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
    setFile(null);
    setFileKey((k) => k + 1);
    setPinCid("");
    setPins([]);
    setPinsLoaded(false);
    setUploadCid("");
    setLimit(30);
    setSearch("");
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

  const probeConnection = useCallback(async (connection: Connection) => {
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
            scopes: ["read"],
          }),
        },
      );
      const response = await fetch(`${grant.endpoint}/v1/tenant/health`, {
        headers: { Authorization: `Bearer ${grant.token}` },
        signal: AbortSignal.timeout(12_000),
      });
      if (!response.ok) throw new Error(`Backend returned ${response.status}`);
      const result = (await response.json()) as {
        peers?: number;
        peerId?: string;
      };
      const health: NodeHealth = {
        state: "online",
        peers: result.peers ?? 0,
        peerId: result.peerId,
        checkedAt: new Date().toISOString(),
      };
      setNodeHealth((current) => ({ ...current, [connection.id]: health }));
      return health;
    } catch (error) {
      const health: NodeHealth = {
        state: "offline",
        checkedAt: new Date().toISOString(),
      };
      setNodeHealth((current) => ({ ...current, [connection.id]: health }));
      throw error;
    }
  }, []);

  useEffect(() => {
    const active = connections.filter(
      (connection) => connection.state === "active",
    );
    if (!active.length) return;
    const checkAll = () => {
      for (const connection of active)
        void probeConnection(connection).catch(() => undefined);
    };
    checkAll();
    if (preferences?.interval === 0) return;
    const timer = window.setInterval(
      checkAll,
      (preferences?.interval ?? 60) * 1000,
    );
    return () => window.clearInterval(timer);
  }, [connections, probeConnection, preferences?.interval]);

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
      const result = await probeConnection(connection);
      setNotice(
        `${connection.name} is online · ${result.peers ?? 0} IPFS peers`,
      );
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
        `Revoke ${connection.name}? Its old grants will expire within five minutes.`,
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
  async function loadPins(nested = false) {
    if (!nested) {
      setBusy(true);
      setNotice("");
    }
    try {
      const access = await grant(["read"]);
      const response = await fetch(`${access.endpoint}/v1/pins`, {
        headers: { Authorization: `Bearer ${access.token}` },
      });
      if (!response.ok) throw new Error(`Backend returned ${response.status}`);
      const body = (await response.json()) as {
        Keys?: Record<string, { Type?: string }>;
      };
      setPinsLoaded(true);
      setPins(
        Object.entries(body.Keys || {}).map(([cid, value]) => ({
          cid,
          type: value.Type || "recursive",
        })),
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not load pins");
    } finally {
      if (!nested) setBusy(false);
    }
  }
  async function upload(event: FormEvent) {
    event.preventDefault();
    if (!file || !activeConnection) return;
    setBusy(true);
    setNotice("");
    try {
      const access = await grant(["write"]);
      const form = new FormData();
      form.append("file", file, file.name);
      const response = await fetch(`${access.endpoint}/v1/ipfs/add`, {
        method: "POST",
        headers: { Authorization: `Bearer ${access.token}` },
        body: form,
      });
      if (!response.ok) throw new Error(`Upload failed (${response.status})`);
      const lines = (await response.text())
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line) as { Hash?: string; Name?: string });
      const result = lines.at(-1);
      if (!result?.Hash) throw new Error("Backend did not return a CID");
      const uploadedFile = file;
      let activitySaved = true;
      try {
        await saveActivity("file.uploaded", result.Hash, {
          name: uploadedFile.name,
          size: uploadedFile.size,
        });
      } catch {
        activitySaved = false;
      }
      setNotice(
        `Uploaded ${uploadedFile.name} · ${result.Hash}${activitySaved ? "" : " · activity sync needs retry"}`,
      );
      setUploadCid(result.Hash);
      setFile(null);
      setFileKey((k) => k + 1);
      await loadPins(true);
      await refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }
  async function changePin(action: "pin" | "unpin", cid = pinCid) {
    if (
      action === "unpin" &&
      !window.confirm(
        "Unpin this CID from " +
          activeConnection?.name +
          "? It may be removed during garbage collection.",
      )
    )
      return;
    if (!activeConnection || !cid) return;
    setBusy(true);
    setNotice("");
    try {
      const access = await grant(["pin"]);
      const response = await fetch(`${access.endpoint}/v1/pins`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${access.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action, cid }),
      });
      if (!response.ok) throw new Error(`Backend returned ${response.status}`);
      await saveActivity(action === "pin" ? "pin.created" : "pin.removed", cid);
      setPinCid("");
      await loadPins(true);
      await refresh();
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : `Could not ${action} CID`,
      );
    } finally {
      setBusy(false);
    }
  }
  async function backupRequest(path = "/v1/backup/r2", init?: RequestInit) {
    const access = await grant(["backup"]);
    const response = await fetch(`${access.endpoint}${path}`, {
      ...init,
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
  async function loadBackupStatus() {
    setBusy(true);
    setNotice("");
    try {
      setBackupStatus(await backupRequest());
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not read backup status",
      );
    } finally {
      setBusy(false);
    }
  }
  async function configureBackup(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const status = await backupRequest("/v1/backup/r2", {
        method: "PUT",
        body: JSON.stringify({
          accountId: r2AccountId,
          accessKeyId: r2AccessKeyId,
          secretAccessKey: r2SecretAccessKey,
          bucket: r2Bucket,
          prefix: r2Prefix,
          retentionDays: r2RetentionDays,
        }),
      });
      setBackupStatus(status);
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
  const matches = pins.filter((pin) => pin.cid.includes(search.trim()));
  function open(name: string) {
    if (view !== name) {
      setFile(null);
      setR2SecretAccessKey("");
      setR2AccessKeyId("");
    }
    setView(name);
    setNotice("");
    if (name === "Files" && activeConnection && !pinsLoaded) void loadPins();
    if (name === "Backups" && activeConnection && !backupStatus)
      void loadBackupStatus();
    if (name === "Activity") void loadActivity(technical);
    if (name === "Settings") window.scrollTo(0, 0);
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
      <div className="workspace-title">
        <div>
          <p className="eyebrow">Workspace</p>
          <h1>{user.name || "My console"}</h1>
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
          {["Overview", "Files", "Backups", "Activity", "Settings"].map(
            (name) => (
              <button
                key={name}
                disabled={busy || loading}
                aria-pressed={view === name}
                onClick={() => open(name)}
              >
                {name}
              </button>
            ),
          )}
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
        (view === "Files" || view === "Backups") && (
          <div className="console-panel empty-state">
            <Icon name="server" size={32} />
            <h2>Connect a node first</h2>
            <p>
              {view === "Files"
                ? "Upload and pin files on your own server."
                : "Store encrypted copies of your node in an R2 bucket."}
            </p>
            <button className="ink-button" onClick={() => open("Connect")}>
              Set up a node <Icon name="arrow" />
            </button>
          </div>
        )}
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
      {view === "Files" && activeConnection && (
        <section className="workspace-section">
          <div className="console-grid">
            <form className="console-panel upload-panel" onSubmit={upload}>
              <p className="eyebrow">Direct transfer</p>
              <h3>Upload a file</h3>
              <p>
                IPFS content can be public. Encrypt sensitive files before
                uploading.
              </p>
              <label className="file-drop">
                <input
                  aria-label="Choose a file"
                  key={fileKey}
                  disabled={busy}
                  type="file"
                  onChange={(event) => setFile(event.target.files?.[0] || null)}
                  required
                />
                <strong>{file?.name || "Choose a file"}</strong>
                <small>
                  {file
                    ? `${file.size.toLocaleString()} bytes`
                    : "The file streams directly to your backend."}
                </small>
              </label>
              <button className="ink-button wide" disabled={busy || !file}>
                Upload and pin <Icon name="arrow" />
              </button>
              {uploadCid && (
                <div className="claim-box">
                  <small>Last upload</small>
                  <code>{uploadCid}</code>
                  <button type="button" onClick={() => void copy(uploadCid)}>
                    Copy CID
                  </button>
                </div>
              )}
            </form>
            <div className="console-panel pins-panel">
              <div className="panel-head">
                <div>
                  <p className="eyebrow">RECURSIVE PINS</p>
                  <h3>Pinned content</h3>
                </div>
                <button
                  className="refresh-button"
                  onClick={() => void loadPins()}
                  disabled={busy}
                >
                  Refresh
                </button>
              </div>
              <div className="pin-input">
                <input
                  aria-label="Content ID"
                  placeholder="Paste a CID"
                  value={pinCid}
                  onChange={(event) => setPinCid(event.target.value.trim())}
                />
                <button
                  onClick={() => void changePin("pin")}
                  disabled={busy || !pinCid}
                >
                  Pin
                </button>
              </div>
              {pins.length > 0 && (
                <input
                  type="search"
                  placeholder="Search by CID"
                  aria-label="Search pins by CID"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setLimit(30);
                  }}
                />
              )}
              {matches.length ? (
                <div className="pin-list">
                  {matches.slice(0, limit).map((pin) => (
                    <div key={pin.cid}>
                      <code>{pin.cid}</code>
                      <button onClick={() => void copy(pin.cid)}>Copy</button>
                      <button
                        onClick={() => void changePin("unpin", pin.cid)}
                        disabled={busy}
                      >
                        Unpin
                      </button>
                    </div>
                  ))}
                  {matches.length > limit && (
                    <button onClick={() => setLimit(limit + 30)}>
                      Show more
                    </button>
                  )}
                </div>
              ) : (
                <div className="empty-state compact">
                  <p>
                    {pinsLoaded ? "No matching pins." : "Refresh to load pins."}
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>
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
              onClick={() => void loadBackupStatus()}
              disabled={busy}
            >
              Check status
            </button>
          </div>
          {!backupStatus ? (
            <p>Check the current configuration before making changes.</p>
          ) : backupStatus.configured ? (
            <div className="backup-summary">
              <div>
                <small>PRIVATE BUCKET</small>
                <strong>{backupStatus.bucket}</strong>
                <code>
                  {backupStatus.prefix} · account {backupStatus.accountHint}
                </code>
              </div>
              <div>
                <small>BACKUP STATE</small>
                <strong>{backupStatus.state.replaceAll("_", " ")}</strong>
                <span>
                  {backupStatus.lastCompletedAt
                    ? `Last completed ${new Date(backupStatus.lastCompletedAt).toLocaleString()}`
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
                  Remove configuration
                </button>
              </div>
            </div>
          ) : (
            <form className="backup-form" onSubmit={configureBackup}>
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
                  Retention days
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
              <div className="backup-consent">
                <Icon name="shield" />
                <p>
                  <strong>Least-privilege credentials only.</strong> Create an
                  R2 token limited to Object Read & Write for this one bucket.
                  OrbitCID never asks for your global API key.
                </p>
              </div>
              <button className="ink-button" disabled={busy}>
                Save encrypted backup configuration <Icon name="arrow" />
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
