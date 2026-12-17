import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "./server.js";
import { SlugStore } from "./store.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(here, "..", "data");
const DATA_FILE = process.env.DATA_FILE || path.join(DATA_DIR, "rubrics.json");
const ASSESSMENTS_FILE = path.join(DATA_DIR, "assessments.json");
const STATIC_DIR = path.resolve(here, "..", "public"); // the frontend (index.html etc.)

const store = new SlugStore(DATA_FILE);
const assessments = new SlugStore(ASSESSMENTS_FILE);
const server = createServer({ store, assessments, staticDir: STATIC_DIR });

server.listen(PORT, () => {
  console.log(`Evaluate server on http://localhost:${PORT}`);
  console.log(`Rubrics stored in ${DATA_FILE}`);
  console.log(`Assessment settings stored in ${ASSESSMENTS_FILE}`);
});
