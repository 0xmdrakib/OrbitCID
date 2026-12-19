import { useEffect, useState } from "react";
import { Icon } from "./icons";

export interface Claim {
  id: string;
  code: string;
  expiresAt: string;
}
const docker = "docker compose --env-file ../../backend/.env";
const guide = "https://github.com/0xmdrakib/OrbitCID#deploy-a-backend";

export function NodeSetup({
  claim,
  label,
  busy,
  onLabel,
  create,
  cancel,
  paired,
  copy,
}: {
  claim: Claim | null;
  label: string;
  busy: boolean;
  onLabel: (value: string) => void;
  create: (event: React.FormEvent) => void;
  cancel: () => void;
  paired: (id: string | null) => void;
  copy: (value: string) => void;
}) {
  const [ready, setReady] = useState(!!claim);
  const [revealed, setRevealed] = useState(false);
  const [retry, setRetry] = useState(false);
  const [seconds, setSeconds] = useState<number | null>(null);
  const step = claim ? 3 : ready ? 2 : 1;
  useEffect(() => {
    setRevealed(false);
    setRetry(false);
    if (!claim) return;
    let timer: number;
    const controller = new AbortController();
    const tick = () =>
      setSeconds(
        Math.max(
          0,
          Math.ceil((Date.parse(claim.expiresAt) - Date.now()) / 1000),
        ),
      );
    tick();
    const clock = window.setInterval(tick, 1000);
    async function check() {
      try {
        const res = await fetch("/api/pairing-claims/" + claim!.id, {
          cache: "no-store",
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(9000),
          ]),
        });
        if (!res.ok) throw Error();
        const result = await res.json();
        if (controller.signal.aborted) return;
        setRetry(false);
        if (result.state === "paired" || result.state === "expired") {
          paired(result.connection_id ?? null);
          return;
        }
      } catch {
        if (controller.signal.aborted) return;
        setRetry(true);
      }
      timer = window.setTimeout(check, document.hidden ? 15000 : 5000);
    }
    void check();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      window.clearInterval(clock);
    };
  }, [claim, paired]);

  function command(text: string) {
    return (
      <div className="command">
        <code>{text}</code>
        <button type="button" onClick={() => copy(text)}>
          Copy
        </button>
      </div>
    );
  }
  return (
    <section className="setup-layout">
      <aside>
        <p className="eyebrow">Connect a node</p>
        <ol>
          {["Prepare", "Name", "Pair"].map((name, i) => (
            <li key={name} aria-current={step === i + 1 ? "step" : undefined}>
              <span>
                {step > i + 1 ? <Icon name="check" size={16} /> : i + 1}
              </span>
              {name}
            </li>
          ))}
        </ol>
      </aside>
      <div className="console-panel setup-body">
        {claim ? (
          <>
            <h2>Pair {label}</h2>
            <p>
              In <code>infra/node</code> on your server, run this command.
            </p>
            {command(docker + " --profile pair run --rm pair")}
            <p>Paste the code only at the terminal prompt. Never share it.</p>
            <div className="pair-secret">
              <small>
                {seconds === null
                  ? "Single use"
                  : seconds
                    ? "Expires in " +
                      Math.floor(seconds / 60) +
                      ":" +
                      String(seconds % 60).padStart(2, "0")
                    : "Checking expiry…"}
              </small>
              <code>{revealed && seconds ? claim.code : "•••• •••• ••••"}</code>
              <div className="row-buttons">
                <button
                  disabled={!seconds || busy}
                  onClick={() => copy(claim.code)}
                >
                  Copy code
                </button>
                <button
                  disabled={!seconds}
                  onClick={() => setRevealed(!revealed)}
                >
                  {revealed ? "Hide" : "Reveal"}
                </button>
              </div>
            </div>
            <p role="status">
              {retry
                ? "Unable to check your server. Retrying…"
                : "Waiting for your server to accept the code…"}
            </p>
            <button className="danger-text" disabled={busy} onClick={cancel}>
              Cancel code
            </button>
          </>
        ) : ready ? (
          <form onSubmit={create}>
            <h2>Name your node</h2>
            <p>Pick a name you’ll recognize when switching between servers.</p>
            <label>
              Node name
              <input
                value={label}
                placeholder="e.g. Studio server"
                disabled={busy}
                onChange={(e) => onLabel(e.target.value)}
                required
                maxLength={80}
              />
            </label>
            <div className="row-buttons">
              <button
                type="button"
                onClick={() => setReady(false)}
                disabled={busy}
              >
                Back
              </button>
              <button className="ink-button" disabled={busy || !label.trim()}>
                Create pairing code <Icon name="arrow" />
              </button>
            </div>
          </form>
        ) : (
          <>
            <h2>Prepare your server</h2>
            <p>
              You’ll need Docker, the OrbitCID repository and an HTTPS address
              for your node.
            </p>
            <details>
              <summary>1 · Install on a PC or VPS</summary>
              <p>In a terminal with Git and Docker Compose, run:</p>
              {command("git clone https://github.com/0xmdrakib/OrbitCID.git")}
              {command("cd OrbitCID/infra/node")}
              {command("cp ../../backend/.env.example ../../backend/.env")}
            </details>
            <details>
              <summary>2 · Set the two addresses</summary>
              <p>
                Edit <code>backend/.env</code>. Use this exact dashboard
                address:
              </p>
              {command("ORBITCID_FRONTEND_ORIGIN=" + window.location.origin)}
              <p>
                Set ORBITCID_BACKEND_PUBLIC_URL to your own HTTPS agent address.
                Route it to 127.0.0.1:8788 with a reverse proxy. Only expose TCP
                and UDP 4001 for the swarm. Never publish ports 5001 or 8080.
              </p>
              <a href={guide} target="_blank" rel="noreferrer">
                Read the setup guide <Icon name="arrow" />
              </a>
            </details>
            <details>
              <summary>3 · Start Kubo and the agent</summary>
              <p>
                From <code>infra/node</code>, start the services.
              </p>
              {command(docker + " up -d --build kubo agent")}
              {command(docker + " ps")}
              <p>Continue when both services are healthy.</p>
            </details>
            <button className="ink-button" onClick={() => setReady(true)}>
              My server is ready <Icon name="arrow" />
            </button>
          </>
        )}
      </div>
    </section>
  );
}
