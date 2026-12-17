// Rubric server on Node's built-in http module (no dependencies).
import http from "node:http";
import path from "node:path";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { parseAssessmentConfig, parseRubric } from "./validate.js";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};
const MAX_BODY_BYTES = 1024 * 1024;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".icns": "image/icns",
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function sendJson(res, status, data, headers = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    ...CORS_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    ...headers,
  });
  res.end(body);
}

function sendEmpty(res, status) {
  res.writeHead(status, CORS_HEADERS);
  res.end();
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    if (Number(req.headers["content-length"] || 0) > MAX_BODY_BYTES) {
      req.resume(); // discard the body so the 413 response can still be sent
      reject(new HttpError(413, "Body too large"));
      return;
    }
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    req.on("data", (chunk) => {
      if (tooLarge) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        tooLarge = true;
        chunks.length = 0;
        reject(new HttpError(413, "Body too large"));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (tooLarge) return;
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(new HttpError(400, "Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function summary({ slug, title, description, criteria, createdAt, updatedAt }) {
  return { slug, title, description, criteriaCount: criteria.length, createdAt, updatedAt };
}

async function handleAssessmentApi(req, res, slug, assessments) {
  if (req.method === "GET") {
    const config = await assessments.get(slug);
    if (!config) return sendJson(res, 404, { error: `No saved settings for assessment "${slug}"` });
    return sendJson(res, 200, config);
  }
  // Create or replace the assessment's settings (rubric, grading schedule, name).
  if (req.method === "PUT") {
    const { value, errors } = parseAssessmentConfig(await readJson(req), { slug });
    if (errors.length) return sendJson(res, 400, { errors });
    const { record, created } = await assessments.save(value);
    return sendJson(res, created ? 201 : 200, record);
  }
  if (req.method === "DELETE") {
    const removed = await assessments.remove(slug);
    if (!removed) return sendJson(res, 404, { error: `No saved settings for assessment "${slug}"` });
    return sendEmpty(res, 204);
  }
  return sendJson(res, 404, { error: "Not found" });
}

async function handleApi(req, res, pathname, store, assessments) {
  if (req.method === "OPTIONS") return sendEmpty(res, 204);

  if (pathname === "/api/health" && req.method === "GET") {
    return sendJson(res, 200, { ok: true });
  }

  if (pathname === "/api/rubrics") {
    if (req.method === "GET") {
      return sendJson(res, 200, (await store.list()).map(summary));
    }
    // Create. Slug comes from body.slug or is derived from the title.
    if (req.method === "POST") {
      const { value, errors } = parseRubric(await readJson(req));
      if (errors.length) return sendJson(res, 400, { errors });
      if (await store.has(value.slug)) {
        return sendJson(res, 409, { error: `Slug "${value.slug}" is already taken` });
      }
      const { record } = await store.save(value);
      return sendJson(res, 201, record, { Location: `/api/rubrics/${record.slug}` });
    }
  }

  const assessmentMatch = pathname.match(/^\/api\/assessments\/([^/]+)$/);
  if (assessmentMatch && assessments) {
    let slug;
    try {
      slug = decodeURIComponent(assessmentMatch[1]);
    } catch {
      return sendJson(res, 400, { error: "Invalid slug" });
    }
    return handleAssessmentApi(req, res, slug, assessments);
  }

  const match = pathname.match(/^\/api\/rubrics\/([^/]+)$/);
  if (match) {
    let slug;
    try {
      slug = decodeURIComponent(match[1]);
    } catch {
      return sendJson(res, 400, { error: "Invalid slug" });
    }

    if (req.method === "GET") {
      const rubric = await store.get(slug);
      if (!rubric) return sendJson(res, 404, { error: `No rubric with slug "${slug}"` });
      return sendJson(res, 200, rubric);
    }
    // Create or replace the rubric at this slug.
    if (req.method === "PUT") {
      const { value, errors } = parseRubric(await readJson(req), { slug });
      if (errors.length) return sendJson(res, 400, { errors });
      const { record, created } = await store.save(value);
      return sendJson(res, created ? 201 : 200, record);
    }
    if (req.method === "DELETE") {
      const removed = await store.remove(slug);
      if (!removed) return sendJson(res, 404, { error: `No rubric with slug "${slug}"` });
      return sendEmpty(res, 204);
    }
  }

  return sendJson(res, 404, { error: "Not found" });
}

async function serveStatic(req, res, pathname, publicRoot) {
  let relative;
  try {
    relative = decodeURIComponent(pathname);
  } catch {
    return false;
  }
  if (relative.endsWith("/")) relative += "index.html";
  const filePath = path.resolve(publicRoot, "." + relative);
  // Stay inside public/ and skip dotfiles.
  if (!filePath.startsWith(publicRoot + path.sep)) return false;
  if (relative.split("/").some((part) => part.startsWith("."))) return false;

  let info;
  try {
    info = await stat(filePath);
  } catch {
    return false;
  }
  if (!info.isFile()) return false;

  res.writeHead(200, {
    "Content-Type": MIME_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream",
    "Content-Length": info.size,
  });
  if (req.method === "HEAD") {
    res.end();
  } else {
    createReadStream(filePath).pipe(res);
  }
  return true;
}

export function createServer({ store, assessments, staticDir }) {
  const publicRoot = staticDir ? path.resolve(staticDir) : null;

  return http.createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, "http://localhost");

      if (pathname === "/api" || pathname.startsWith("/api/")) {
        return await handleApi(req, res, pathname, store, assessments);
      }

      if (publicRoot && (req.method === "GET" || req.method === "HEAD")) {
        if (await serveStatic(req, res, pathname, publicRoot)) return;
      }

      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
    } catch (err) {
      if (res.headersSent) return res.destroy();
      if (err instanceof HttpError) return sendJson(res, err.status, { error: err.message });
      console.error(err);
      sendJson(res, 500, { error: "Internal server error" });
    }
  });
}
