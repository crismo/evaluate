import express from "express";
import { parseRubric } from "./validate.js";

export function createApp({ store, staticDir } = {}) {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  // Allow the existing frontend to call the API even when served from elsewhere.
  app.use("/api", (req, res, next) => {
    res.set("Access-Control-Allow-Origin", "*");
    res.set("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
    res.set("Access-Control-Allow-Headers", "Content-Type");
    if (req.method === "OPTIONS") return res.sendStatus(204);
    next();
  });

  app.get("/api/health", (req, res) => res.json({ ok: true }));

  // List rubrics (summary only).
  app.get("/api/rubrics", async (req, res) => {
    const rubrics = await store.list();
    res.json(
      rubrics.map(({ slug, title, description, criteria, createdAt, updatedAt }) => ({
        slug,
        title,
        description,
        criteriaCount: criteria.length,
        createdAt,
        updatedAt,
      }))
    );
  });

  // Fetch one rubric by slug.
  app.get("/api/rubrics/:slug", async (req, res) => {
    const rubric = await store.get(req.params.slug);
    if (!rubric) return res.status(404).json({ error: `No rubric with slug "${req.params.slug}"` });
    res.json(rubric);
  });

  // Create a rubric. Slug comes from body.slug or is derived from the title.
  app.post("/api/rubrics", async (req, res) => {
    const { value, errors } = parseRubric(req.body);
    if (errors.length) return res.status(400).json({ errors });
    if (await store.has(value.slug)) {
      return res.status(409).json({ error: `Slug "${value.slug}" is already taken` });
    }
    const { record } = await store.save(value);
    res.status(201).location(`/api/rubrics/${record.slug}`).json(record);
  });

  // Create or replace a rubric at a given slug.
  app.put("/api/rubrics/:slug", async (req, res) => {
    const { value, errors } = parseRubric(req.body, { slug: req.params.slug });
    if (errors.length) return res.status(400).json({ errors });
    const { record, created } = await store.save(value);
    res.status(created ? 201 : 200).json(record);
  });

  app.delete("/api/rubrics/:slug", async (req, res) => {
    const removed = await store.remove(req.params.slug);
    if (!removed) return res.status(404).json({ error: `No rubric with slug "${req.params.slug}"` });
    res.sendStatus(204);
  });

  app.use("/api", (req, res) => res.status(404).json({ error: "Not found" }));

  // Optionally serve the existing static frontend (index.html etc.).
  if (staticDir) app.use(express.static(staticDir));

  // Malformed JSON and unexpected errors.
  app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON body" });
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}
