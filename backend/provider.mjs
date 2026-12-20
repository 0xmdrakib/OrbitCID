import { randomBytes } from "node:crypto";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { validProject } from "./catalog.mjs";

// Only inert formats can render on the agent origin. Never serve HTML or SVG inline.
const previewTypes = new Map(Object.entries({
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif",
  webp: "image/webp", avif: "image/avif", ico: "image/x-icon",
  txt: "text/plain; charset=utf-8", md: "text/plain; charset=utf-8",
  json: "application/json", mp3: "audio/mpeg", mp4: "video/mp4", webm: "video/webm",
}));
const privateLimit = 16 * 1024 * 1024;
const validCid = (cid) =>
  typeof cid === "string" &&
  /^(Qm[1-9A-HJ-NP-Za-km-z]{44}|b[a-z2-7]{20,119})$/.test(cid);
async function bounded(stream, max) {
  const chunks = [];
  let size = 0;
  for await (const chunk of stream) {
    size += chunk.length;
    if (size > max) throw Error("Size limit exceeded");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
export function provider({
  catalog,
  tenantAuthorized,
  kuboPost,
  json,
  readJson,
  corsHeaders,
  maxUploadBytes,
}) {
  let changing = false;
  let readers = 0;
  const windows = new Map();
  function limited(key, limit) {
    const minute = Math.floor(Date.now() / 60000);
    const old = windows.get(key);
    const count = old?.minute === minute ? old.count + 1 : 1;
    windows.set(key, { minute, count });
    if (windows.size > 1000)
      for (const [k, v] of windows) if (v.minute !== minute) windows.delete(k);
    return count > limit;
  }
  async function roots() {
    const result = await (
      await kuboPost("/api/v0/pin/ls?type=recursive&enc=json")
    ).json();
    if (!result.Keys) throw Error("Invalid pin list");
    return new Set(Object.keys(result.Keys));
  }
  return async (req, res) => {
    const url = new URL(req.url, "http://node.invalid");
    const path = url.pathname;
    const method = req.method;
    const reply = (status, data) => json(res, status, data, req);
    const fail = (status, error) => reply(status, { error });
    const guest = path.startsWith("/ipfs/");
    const keys = path === "/v2/keys";
    const read = method === "GET" || method === "HEAD";
    const scope = keys
      ? "keys"
      : read
        ? "read"
        : method === "PUT"
          ? "write"
          : "pin";
    const auth = req.headers.authorization || "";
    let principal = null;
    if (!catalog) return fail(401, "Pair the node first");
    if (guest) {
      if (!read || limited("public", 180))
        return fail(429, "Gateway unavailable");
    } else if (!keys && auth.startsWith("Bearer orb_")) {
      principal = catalog.authorize(auth.slice(7), scope);
      if (!principal || req.headers.origin)
        return fail(403, "Use a valid server-side key with the required scope");
      if (limited(principal.id, 60))
        return fail(429, "Key request limit reached");
    } else if (!tenantAuthorized(req, scope, !read))
      return fail(401, "Unauthorized");
    try {
      if (keys) {
        if (method === "GET") return reply(200, { keys: catalog.keys(), projects: catalog.projects() });
        if (method === "POST")
          return reply(201, catalog.create(await readJson(req, 4096)));
        if (method === "DELETE")
          return reply(200, {
            revoked: catalog.revoke(url.searchParams.get("id") || ""),
          });
        return fail(405, "Method not allowed");
      }
      const project =
        principal?.project ?? url.searchParams.get("project") ?? "default";
      if (
        !validProject(project) ||
        (project === "kubo" && (principal || method !== "DELETE")) ||
        (principal &&
          url.searchParams.has("project") &&
          project !== url.searchParams.get("project"))
      )
        return fail(400, "Invalid project");
      if (path === "/v2/files" && method === "GET") {
        const pinned = await roots();
        const files = catalog
          .list(principal?.project)
          .filter((f) => pinned.has(f.cid));
        if (!principal) {
          for (const file of files) pinned.delete(file.cid);
          for (const cid of pinned)
            files.push({
              cid,
              project: "",
              visibility: "external",
              name: "Kubo pin",
            });
        }
        return reply(200, principal ? { files } : { files, projects: catalog.projects() });
      }
      const cid = path.match(/^\/(?:ipfs|v2\/files)\/([^/]+)$/)?.[1];
      if (read) {
        if (!validCid(cid)) return fail(404, "Unknown file");
        const item = guest
          ? catalog.published(cid)
          : catalog.find(cid, project);
        if (!item || (guest && item.visibility !== "public"))
          return fail(404, "Unknown file");
        if (readers >= 8) return fail(429, "Too many downloads");
        readers++;
        try {
          const upstream = await kuboPost(
            "/api/v0/cat?arg=" + cid + "&offline=true",
          );
          const extension = /\.([a-z0-9]+)$/i.exec(item.name)?.[1]?.toLowerCase();
          const preview = guest && !url.searchParams.has("download") && previewTypes.get(extension);
          const headers = {
            "cache-control": "private, no-store",
            "content-type": preview || "application/octet-stream",
            "content-disposition":
              (preview ? "inline" : "attachment") + "; filename*=UTF-8''" + encodeURIComponent(item.name),
            "x-content-type-options": "nosniff",
            "content-security-policy": "sandbox; default-src 'none'",
            ...(guest
              ? { "access-control-allow-origin": "*" }
              : corsHeaders(req)),
          };
          if (method === "HEAD") {
            await upstream.body.cancel();
            res.writeHead(200, headers);
            return res.end();
          }
          if (item.visibility === "private") {
            const plain = catalog.open(
              await bounded(upstream.body, privateLimit + 28),
              item.project,
            );
            res.writeHead(200, headers);
            return res.end(plain);
          }
          res.writeHead(200, headers);
          return await pipeline(Readable.fromWeb(upstream.body), res);
        } finally {
          readers--;
        }
      }
      if (changing)
        return fail(
          409,
          "Another file operation is in progress. Retry shortly.",
        );
      changing = true;
      try {
        if (path === "/v2/files" && method === "PUT") {
          const visibility = url.searchParams.get("visibility") ?? "public";
          if (!["public", "private"].includes(visibility))
            return fail(400, "Select public or private");
          const name = (url.searchParams.get("name") || "file").replace(
            /[\x00-\x1f\\/]/g,
            "_",
          );
          if (name.length > 255) return fail(400, "Shorten the file name");
          const size = Number(req.headers["content-length"]);
          if (!Number.isSafeInteger(size) || size < 0)
            return fail(411, "Content-Length required");
          if (
            size > maxUploadBytes ||
            (visibility === "private" && size > privateLimit)
          )
            return fail(413, "File exceeds upload limit");
          const existing = await roots();
          const data =
            visibility === "private"
              ? [catalog.seal(await bounded(req, privateLimit), project)]
              : req;
          const boundary = randomBytes(24).toString("hex");
          async function* parts() {
            yield Buffer.from(
              "--" +
                boundary +
                '\r\nContent-Disposition: form-data; name="file"; filename="data"\r\nContent-Type: application/octet-stream\r\n\r\n',
            );
            yield* data;
            yield Buffer.from("\r\n--" + boundary + "--\r\n");
          }
          const added = await kuboPost(
            "/api/v0/add?cid-version=1&raw-leaves=true&pin=true&progress=false&chunker=size-1048576",
            Readable.from(parts()),
            { "content-type": "multipart/form-data; boundary=" + boundary },
          );
          const hash = (await added.json()).Hash;
          if (!validCid(hash)) throw Error("Invalid Kubo result");
          if (existing.has(hash) && !catalog.find(hash))
            catalog.record("kubo", hash, "Kubo pin", "external", null);
          catalog.record(project, hash, name, visibility, size);
          return reply(201, { cid: hash, project, visibility });
        }
        if (path === "/v2/files" && method === "POST") {
          const input = await readJson(req, 1024);
          if (!validCid(input.cid)) return fail(400, "Invalid CID");
          if ((await roots()).has(input.cid))
            return fail(409, "CID is already pinned");
          const result = await (
            await kuboPost("/api/v0/pin/add?recursive=true&arg=" + input.cid)
          ).json();
          const root = result.Pins?.[0];
          if (!validCid(root)) throw Error();
          catalog.record(project, root, "IPFS pin", "public", null);
          return reply(201, { cid: root });
        }
        if (validCid(cid) && method === "DELETE") {
          const external =
            !principal &&
            url.searchParams.get("external") === "1" &&
            !catalog.find(cid);
          if (!external && !catalog.find(cid, project))
            return fail(404, "Unknown file");
          if (!catalog.shared(cid))
            await (await kuboPost("/api/v0/pin/rm?arg=" + cid)).json();
          catalog.forget(cid, project);
          return reply(200, { removed: true });
        }
        return fail(405, "Unsupported file operation");
      } finally {
        changing = false;
      }
    } catch {
      if (res.headersSent) return res.destroy();
      return fail(
        keys ? 400 : 502,
        keys
          ? "Check the key settings and 100-key limit."
          : "Node operation failed. Check Kubo and retry.",
      );
    }
  };
}
