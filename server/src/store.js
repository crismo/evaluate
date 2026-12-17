// Simple JSON-file store for rubrics, keyed by slug.
import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import path from "node:path";

export class RubricStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.rubrics = null; // Map<slug, rubric>, loaded lazily
    this.writeQueue = Promise.resolve();
  }

  async load() {
    if (this.rubrics) return;
    try {
      const raw = await readFile(this.filePath, "utf8");
      const list = JSON.parse(raw);
      this.rubrics = new Map(list.map((r) => [r.slug, r]));
    } catch (err) {
      if (err.code !== "ENOENT") throw err;
      this.rubrics = new Map();
    }
  }

  // Serialize writes and write atomically (temp file + rename).
  persist() {
    this.writeQueue = this.writeQueue.then(async () => {
      await mkdir(path.dirname(this.filePath), { recursive: true });
      const tmp = `${this.filePath}.tmp`;
      const data = JSON.stringify([...this.rubrics.values()], null, 2);
      await writeFile(tmp, data, "utf8");
      await rename(tmp, this.filePath);
    });
    return this.writeQueue;
  }

  async list() {
    await this.load();
    return [...this.rubrics.values()];
  }

  async get(slug) {
    await this.load();
    return this.rubrics.get(slug) ?? null;
  }

  async has(slug) {
    await this.load();
    return this.rubrics.has(slug);
  }

  async save(rubric) {
    await this.load();
    const now = new Date().toISOString();
    const existing = this.rubrics.get(rubric.slug);
    const record = {
      ...rubric,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.rubrics.set(rubric.slug, record);
    await this.persist();
    return { record, created: !existing };
  }

  async remove(slug) {
    await this.load();
    const existed = this.rubrics.delete(slug);
    if (existed) await this.persist();
    return existed;
  }
}
