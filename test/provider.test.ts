import { it, expect } from "vitest";
import { generateKeyPairSync, randomUUID } from "node:crypto";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { sign } from "node:crypto";

const pairing = {
  version: 1,
  connectionId: randomUUID(),
  ownerId: "test",
  issuer: "https://app.example.com",
  frontendOrigin: "https://app.example.com",
  audience: "node",
  backendPrivateKey: generateKeyPairSync("ed25519").privateKey.export({
    format: "jwk",
  }),
};
const signer = generateKeyPairSync("ed25519");
const encode = (v: unknown) =>
  Buffer.from(JSON.stringify(v)).toString("base64url");
function grant(scope: string) {
  const data =
    encode({ alg: "EdDSA", kid: "owner" }) +
    "." +
    encode({
      typ: "orbitcid-backend-grant",
      iss: pairing.issuer,
      sub: "test",
      aud: "node",
      exp: Math.floor(Date.now() / 1000) + 120,
      scope,
      jti: randomUUID(),
    });
  return (
    data +
    "." +
    sign(null, Buffer.from(data), signer.privateKey).toString("base64url")
  );
}

it("enforces key scopes, project isolation, public delivery and encrypted Kubo storage", async () => {
  const folder = await mkdtemp(join(tmpdir(), "orbitcid-agent-"));
  const file = join(folder, "pairing.json");
  await writeFile(
    file,
    JSON.stringify({
      ...pairing,
      grantKeys: [
        { ...signer.publicKey.export({ format: "jwk" }), kid: "owner" },
      ],
    }),
  );
  const port = String(30000 + Math.floor(Math.random() * 20000));
  const kubo = process.env.ORBITCID_TEST_KUBO;
  const child = spawn(process.execPath, ["infra/kubo/bridge.mjs"], {
    env: {
      ...process.env,
      PORT: port,
      PAIRING_CONFIG_PATH: file,
      KUBO_API: kubo || "http://127.0.0.1:1",
      AGENT_HOST: "127.0.0.1",
    },
    stdio: "inherit",
  });
  const request = (path: string, token = "", method = "GET", body?: string) =>
    fetch("http://127.0.0.1:" + port + path, {
      method,
      body,
      headers: token ? { Authorization: "Bearer " + token } : {},
    });
  try {
    for (let i = 0; i < 50; i++) {
      try {
        await request("/");
        break;
      } catch {
        await delay(60);
      }
    }
    const create = async (project: string, scope: string, days = 7) =>
      (
        await (
          await request(
            "/v2/keys",
            grant("keys"),
            "POST",
            JSON.stringify({ project, scope, name: "test", days }),
          )
        ).json()
      ).token;
    const a = await create("a", "manage", 0),
      b = await create("b", "manage"),
      read = await create("a", "read");
    expect(a).toMatch(/^orb_/);
    expect((await request("/v2/keys", a)).status).toBe(401);
    expect((await request("/v2/files?project=a", b)).status).toBe(400);
    expect((await request("/v2/files", read, "PUT", "data")).status).toBe(403);
    const listing = await (await request("/v2/keys", grant("keys"))).json();
    expect(JSON.stringify(listing)).not.toContain(a);
    expect(listing.keys).toHaveLength(3);
    expect((await request("/v2/summary", a)).status).toBe(401);
    expect((await request("/v2/summary", grant("read"))).status).toBe(401);
    const summary = await (
      await request("/v2/summary", grant("overview"))
    ).json();
    expect(summary.keys).toHaveLength(3);
    expect(Object.keys(summary.keys[0]).sort()).toEqual(["expires", "project"]);
    expect(summary.count).toBe(0);
    expect(listing.projects).toEqual(["a", "b"]);
    expect(listing.keys.filter((k: {expires:number}) => k.expires === 0)).toHaveLength(1);
    expect((await request("/v2/files?project=b", a)).status).toBe(400);
    if (kubo) {
      const upload = async (token: string, visibility = "public") => {
        const r = await request(
          "/v2/files?name=example.txt&visibility=" + visibility,
          token,
          "PUT",
          "hello-" + pairing.connectionId,
        );
        expect(r.status).toBe(201);
        return (await r.json()).cid;
      };
      const p = await upload(a, "private");
      expect((await request("/ipfs/" + p)).status).toBe(404);
      expect((await request("/v2/files/" + p, b)).status).toBe(404);
      expect(await (await request("/v2/files/" + p, read)).text()).toBe(
        "hello-" + pairing.connectionId,
      );
      expect(
        await (
          await fetch(kubo + "/api/v0/cat?arg=" + p, { method: "POST" })
        ).text(),
      ).not.toContain(pairing.connectionId);
      const pub = await upload(a);
      const preview = await request("/ipfs/" + pub, "", "HEAD");
      expect(preview.headers.get("content-type")).toContain("text/plain");
      expect(preview.headers.get("content-disposition")).toMatch(/^inline/);
      const download = await request("/ipfs/" + pub + "?download=1", "", "HEAD");
      expect(download.headers.get("content-disposition")).toMatch(/^attachment/);
      expect(await (await request("/ipfs/" + pub)).text()).toBe(
        "hello-" + pairing.connectionId,
      );
      expect((await request("/v2/files/" + pub, b, "DELETE")).status).toBe(404);
      expect(await upload(b)).toBe(pub);
      expect((await request("/v2/files/" + pub, a, "DELETE")).status).toBe(200);
      expect((await request("/ipfs/" + pub)).status).toBe(200);
      expect((await request("/v2/files/" + pub, b, "DELETE")).status).toBe(200);
      expect((await request("/ipfs/" + pub)).status).toBe(404);
    }
    await request(
      "/v2/keys?id=" +
        listing.keys.find((k: { scope: string }) => k.scope === "read").id,
      grant("keys"),
      "DELETE",
    );
    expect((await request("/v2/files", read)).status).toBe(403);
  } finally {
    if (child.exitCode === null) {
      const done = once(child, "exit");
      child.kill();
      await done;
    }
    await rm(folder, { recursive: true, force: true });
  }
}, 25000);
