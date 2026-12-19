import { Icon } from "./icons";
import "./home.css";

const questions = [
  [
    "Where do my files go?",
    "Uploads go from your browser to the Kubo node you select. OrbitCID stores account details, node connections and activity records, including content IDs, but not the uploaded files.",
  ],
  [
    "Does signing in make my files private?",
    "No. Sign-in protects your console. Other IPFS peers may retrieve content from your public node if they know its content ID. Encrypt confidential files before uploading them.",
  ],
  [
    "Can I use my own computer?",
    "Yes. Run Docker on a computer or VPS with persistent storage and an HTTPS address for the OrbitCID agent. Keep the Kubo administration API private.",
  ],
  [
    "What happens if my node goes offline?",
    "Your node stops serving files until it reconnects. Other peers may still serve their copies. For recovery, you can save encrypted snapshots in your own Cloudflare R2 bucket.",
  ],
  [
    "Can I remove a file from IPFS?",
    "Unpinning releases your node’s copy for garbage collection. It cannot erase copies already stored by other peers.",
  ],
] as const;

const steps = [
  [
    "shield",
    "Sign in",
    "Use Google to open your workspace. Only you can see your connections and activity.",
  ],
  [
    "link",
    "Pair your node",
    "Run OrbitCID on a PC, VPS or cloud server. Enter a one-time code on that machine to connect it.",
  ],
  [
    "database",
    "Pin your files",
    "Upload directly to your node, copy the content ID and keep an encrypted backup if you need one.",
  ],
] as const;

export function PublicHome() {
  return (
    <main>
      <section className="hero">
        <div>
          <p className="eyebrow">Self-hosted IPFS</p>
          <h1>
            Your files.
            <br />
            <em>Your orbit.</em>
          </h1>
          <p>
            Manage your IPFS nodes, pin files and back up your data from one
            workspace. You choose where it all runs.
          </p>
          <div className="actions">
            <a href="#setup" className="ink-button">
              How it works <Icon name="arrow" />
            </a>
            <a href="https://github.com/0xmdrakib/OrbitCID">View source</a>
          </div>
        </div>
        <svg className="art" aria-hidden="true" viewBox="0 0 540 480">
          <defs>
            <radialGradient id="terra" cx=".28" cy=".2" r=".84">
              <stop stopColor="#ffd599" />
              <stop offset=".48" stopColor="#ff803b" />
              <stop offset=".78" stopColor="#f45419" />
              <stop offset="1" stopColor="#aa3008" />
            </radialGradient>
            <pattern
              id="grid"
              width="16"
              height="16"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="8" cy="8" r=".95" fill="#b3a28e" />
            </pattern>
            <pattern
              id="grain"
              width="3"
              height="3"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="1" cy="1" r=".8" fill="#612400" />
            </pattern>
          </defs>
          <circle cx="270" cy="240" r="235" fill="url(#grid)" opacity=".55" />
          <g
            transform="translate(270 240) rotate(-26)"
            fill="none"
            stroke="#29241f"
          >
            <circle r="204" strokeDasharray="2 7" opacity=".48" />
            <ellipse rx="278" ry="82" />
            <ellipse rx="246" ry="61" opacity=".48" />
            <circle r="155" fill="url(#terra)" stroke="none" />
            <circle r="155" fill="url(#grain)" opacity=".15" />
            <g stroke="#fff2cf" opacity=".44">
              {[26, 52, 76, 98, 117, 133, 145, 152].map((r) => (
                <ellipse key={r} rx={r} ry="155" />
              ))}
              {[-140, -116, -82, -42, 0, 42, 82, 116, 140].map((y) => {
                const x = Math.sqrt(155 ** 2 - y ** 2);
                return (
                  <path
                    key={y}
                    d={`M${-x} ${y} q${x} ${x * 0.34} ${2 * x} 0`}
                  />
                );
              })}
            </g>
            <path d="M-278 0a278 82 0 0 0 556 0" strokeWidth="2" />
            <path d="M-246 0a246 61 0 0 0 492 0" />
            <circle cx="-224" cy="48.5" r="14" fill="#221e19" />
            <circle cx="200" cy="-48" r="10" fill="#ff6928" />
            <circle cy="-204" r="5" fill="#221e19" />
            <circle cx="107" cy="174" r="6" fill="#fffaf0" />
          </g>
        </svg>
      </section>
      <section id="setup">
        <div className="panel-head">
          <h2>How it works</h2>
          <a href="https://github.com/0xmdrakib/OrbitCID#deploy-a-backend">
            Setup guide <Icon name="arrow" size={16} />
          </a>
        </div>
        <div className="steps">
          {steps.map(([icon, title, copy], i) => (
            <article key={title}>
              <div className="panel-head">
                <Icon name={icon} size={25} />
                <small>0{i + 1}</small>
              </div>
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="tour" aria-labelledby="tour-title">
        <div>
          <p className="eyebrow">Inside the console</p>
          <h2 id="tour-title">
            From a file to <em>a CID.</em>
          </h2>
          <p>
            Upload an image and Kubo gives it a content identifier, or CID. Use
            it in your app to point to that exact version of the file.
          </p>
          <figure>
            <figcaption>Example · Image upload</figcaption>
            <ol>
              <li>
                <Icon name="database" />
                <span>cover.png</span>
                <small>Browser</small>
              </li>
              <li>
                <Icon name="server" />
                <span>Studio node</span>
                <small>Kubo</small>
              </li>
              <li>
                <Icon name="link" />
                <span>ipfs://bafy…7xq</span>
                <small>Pinned</small>
              </li>
            </ol>
          </figure>
        </div>
        <div className="capabilities">
          <article>
            <Icon name="orbit" />
            <div>
              <h3>Check your nodes</h3>
              <p>
                Switch between servers, see how many peers are connected and
                check when Kubo last responded.
              </p>
            </div>
          </article>
          <article>
            <Icon name="link" />
            <div>
              <h3>Keep a version available</h3>
              <p>
                Pin a CID so your node keeps the file. Search your pins, copy an
                address or unpin an older version.
              </p>
            </div>
          </article>
          <article>
            <Icon name="shield" />
            <div>
              <h3>Plan for recovery</h3>
              <p>
                Choose a backup bucket and retention period. Start an encrypted
                backup from the console and check when it finished.
              </p>
            </div>
          </article>
        </div>
      </section>
      <section className="questions" aria-labelledby="questions-title">
        <div>
          <p className="eyebrow">Before you connect</p>
          <h2 id="questions-title">Common questions</h2>
        </div>
        <div>
          {questions.map(([title, answer]) => (
            <details key={title}>
              <summary>
                {title}
                <Icon name="chevron" />
              </summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
    </main>
  );
}
