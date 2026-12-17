// Simple JSON-file store of records keyed by slug (used for rubrics and assessments).
import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import path from "node:path";

export class SlugStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.records = null; // Map<slug, rubric>, loaded lazily
    this.writeQueue = Promise.resolve();
  }

  async load() {
    if (this.records) return;
    try {
      const raw = await readFile(this.filePath, "utf8");
      const list = JSON.parse(raw);
      this.records = new Map(list.map((r) => [r.slug, r]));
    } catch (err) {
      if (err.code !== "ENOENT") throw err;
      this.records = new Map();
    }
  }

  // Serialize writes and write atomically (temp file + rename).
  persist() {
    this.writeQueue = this.writeQueue.then(async () => {
      await mkdir(path.dirname(this.filePath), { recursive: true });
      const tmp = `${this.filePath}.tmp`;
      const data = JSON.stringify([...this.records.values()], null, 2);
      await writeFile(tmp, data, "utf8");
      await rename(tmp, this.filePath);
    });
    return this.writeQueue;
  }

  async list() {
    await this.load();
    return [...this.records.values()];
  }

  async get(slug) {
    await this.load();
    return this.records.get(slug) ?? null;
  }

  async has(slug) {
    await this.load();
    return this.records.has(slug);
  }

  async save(rubric) {
    await this.load();
    const now = new Date().toISOString();
    const existing = this.records.get(rubric.slug);
    const record = {
      ...rubric,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.records.set(rubric.slug, record);
    await this.persist();
    return { record, created: !existing };
  }

  async remove(slug) {
    await this.load();
    const existed = this.records.delete(slug);
    if (existed) await this.persist();
    return existed;
  }
}
