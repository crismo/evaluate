// Import public/rubric.json + public/grading-schedule.json as the "default" rubric.
// Usage: npm run seed [-- <slug> "<title>"]
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { RubricStore } from "../src/store.js";
import { parseRubric } from "../src/validate.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(here, "..", "public");
const DATA_FILE = process.env.DATA_FILE || path.join(here, "..", "data", "rubrics.json");

const [slug = "default", title = "Default rubric"] = process.argv.slice(2);
const rubric = JSON.parse(await readFile(path.join(publicDir, "rubric.json"), "utf8"));
const gradingSchedule = JSON.parse(await readFile(path.join(publicDir, "grading-schedule.json"), "utf8"));

const { value, errors } = parseRubric({ slug, title, ...rubric, gradingSchedule });
if (errors.length) {
  console.error("rubric.json is not valid:\n - " + errors.join("\n - "));
  process.exit(1);
}
const { created } = await new RubricStore(DATA_FILE).save(value);
console.log(`${created ? "Created" : "Updated"} rubric "${slug}" in ${DATA_FILE}`);
