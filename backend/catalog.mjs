import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import {
  createHash,
  randomBytes,
  randomUUID,
  createCipheriv,
  createDecipheriv,
  hkdfSync,
} from "node:crypto";

const digest = (value) => createHash("sha256").update(value).digest("hex");
export const validProject = (name) =>
  typeof name === "string" && /^[a-z0-9][a-z0-9_-]{0,47}$/.test(name);

export class Catalog {
  constructor(path, pairing) {
    this.db = new DatabaseSync(path);
    this.connection = pairing.connectionId;
    this.key = hkdfSync(
      "sha256",
      Buffer.from(pairing.backendPrivateKey.d, "base64url"),
      this.connection,
      "orbitcid/private/v1",
      32,
    );
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS tokens (
        id TEXT PRIMARY KEY, connection TEXT, project TEXT, name TEXT,
        digest TEXT UNIQUE, scope TEXT, expires INTEGER, created INTEGER
      );
      CREATE TABLE IF NOT EXISTS files (
        connection TEXT, project TEXT, cid TEXT, name TEXT, visibility TEXT,
        bytes INTEGER, created INTEGER, PRIMARY KEY(connection,project,cid)
      );
      CREATE INDEX IF NOT EXISTS files_by_cid ON files(cid,connection);
      CREATE INDEX IF NOT EXISTS files_by_date ON files(connection,created DESC);`);
  }
  summary() {
    const projects = this.db
      .prepare(
        `
      SELECT project, COUNT(*) AS files, SUM(visibility='private') AS private
      FROM files WHERE connection=? AND project!='kubo' GROUP BY project
    `,
      )
      .all(this.connection);
    const keys = this.db
      .prepare("SELECT project,expires FROM tokens WHERE connection=?")
      .all(this.connection);
    const { count } = this.db
      .prepare(
        "SELECT COUNT(DISTINCT cid) AS count FROM files WHERE connection=? AND project!='kubo'",
      )
      .get(this.connection);
    return { projects, keys, count };
  }
  projects() {
    return this.db.prepare(`
      SELECT project FROM files WHERE connection=? AND project!='kubo'
      UNION SELECT project FROM tokens WHERE connection=? ORDER BY project
    `).all(this.connection, this.connection).map(row => row.project);
  }
  keys() {
    return this.db
      .prepare(
        "SELECT id,project,name,scope,created,expires FROM tokens WHERE connection=? ORDER BY created DESC",
      )
      .all(this.connection);
  }
  create({ project, name, scope, days }) {
    if (
      project === "kubo" ||
      !validProject(project) ||
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 60 ||
      !["read", "upload", "manage"].includes(scope) ||
      ![0, 7, 30, 90, 365].includes(days)
    )
      throw Error("Invalid key settings");
    if (this.keys().length >= 100)
      throw Error("Remove unused keys first (100 per node)");
    const token = "orb_" + randomBytes(32).toString("base64url");
    const now = Date.now();
    this.db
      .prepare("INSERT INTO tokens VALUES (?,?,?,?,?,?,?,?)")
      .run(
        randomUUID(),
        this.connection,
        project,
        name.trim(),
        digest(token),
        scope,
        days === 0 ? 0 : now + days * 86400000,
        now,
      );
    return { token };
  }
  revoke(id) {
    return (
      this.db
        .prepare("DELETE FROM tokens WHERE connection=? AND id=?")
        .run(this.connection, id).changes === 1
    );
  }
  authorize(token, action) {
    const row = this.db
      .prepare(
        "SELECT id,project,scope FROM tokens WHERE connection=? AND digest=? AND (expires=0 OR expires>?)",
      )
      .get(this.connection, digest(token), Date.now());
    if (!row) return null;
    if (
      action === "read" ||
      (action === "write" && row.scope !== "read") ||
      (action === "pin" && row.scope === "manage")
    )
      return row;
    return null;
  }
  list(project = null) {
    return this.db
      .prepare(
        "SELECT project,cid,name,visibility,bytes,created FROM files WHERE connection=? AND (? IS NULL OR project=?) ORDER BY created DESC",
      )
      .all(this.connection, project, project);
  }
  published(cid) {
    return this.db
      .prepare(
        "SELECT name,visibility FROM files WHERE connection=? AND cid=? AND visibility='public'",
      )
      .get(this.connection, cid);
  }
  find(cid, project = null) {
    return this.db
      .prepare(
        "SELECT project,cid,name,visibility FROM files WHERE connection=? AND cid=? AND (? IS NULL OR project=?)",
      )
      .get(this.connection, cid, project, project);
  }
  record(project, cid, name, visibility, bytes) {
    this.db
      .prepare("INSERT OR IGNORE INTO files VALUES(?,?,?,?,?,?,?)")
      .run(this.connection, project, cid, name, visibility, bytes, Date.now());
  }
  forget(cid, project) {
    this.db
      .prepare("DELETE FROM files WHERE connection=? AND cid=? AND project=?")
      .run(this.connection, cid, project);
  }
  shared(cid) {
    return (
      this.db.prepare("SELECT count(*) AS n FROM files WHERE cid=?").get(cid)
        .n > 1
    );
  }
  seal(data, project) {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    cipher.setAAD(Buffer.from(project));
    const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), encrypted]);
  }
  open(data, project) {
    const cipher = createDecipheriv(
      "aes-256-gcm",
      this.key,
      data.subarray(0, 12),
    );
    cipher.setAAD(Buffer.from(project));
    cipher.setAuthTag(data.subarray(12, 28));
    return Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]);
  }
}

// Only restore file ownership for a recovery run with the original pairing.
// Project keys are deliberately not resurrected by a snapshot.
if (process.argv[2] === "--restore") {
  const pairing = JSON.parse(
    readFileSync(process.env.PAIRING_CONFIG_PATH, "utf8"),
  );
  const catalog = new Catalog("/var/lib/orbitcid/catalog.sqlite", pairing);
  const files = JSON.parse(readFileSync(process.argv[3], "utf8"));
  catalog.db.exec("BEGIN");
  for (const file of files) {
    if (
      !validProject(file.project) ||
      !["private", "public", "external"].includes(file.visibility) ||
      !/^[A-Za-z0-9]{20,120}$/.test(file.cid)
    )
      throw Error("Invalid snapshot entry");
    catalog.record(
      file.project,
      file.cid,
      file.name,
      file.visibility,
      file.bytes,
    );
  }
  catalog.db.exec("COMMIT");
  catalog.db.close();
}
