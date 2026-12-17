import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "./server.js";
import { RubricStore } from "./store.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const DATA_FILE = process.env.DATA_FILE || path.join(here, "..", "data", "rubrics.json");
const STATIC_DIR = path.resolve(here, "..", "public"); // the frontend (index.html etc.)

const store = new RubricStore(DATA_FILE);
const server = createServer({ store, staticDir: STATIC_DIR });

server.listen(PORT, () => {
  console.log(`Evaluate server on http://localhost:${PORT}`);
  console.log(`Rubrics stored in ${DATA_FILE}`);
});
