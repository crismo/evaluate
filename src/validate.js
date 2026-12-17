// Validation mirrors what the frontend (index.html) accepts for rubric.json
// and grading-schedule.json, so anything stored here can be rendered there.

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugify(text) {
  return String(text)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function isNumeric(value) {
  return Number.isFinite(Number(value));
}

export function validateCriteria(criteria, errors) {
  if (!Array.isArray(criteria) || criteria.length === 0) {
    errors.push("criteria must be a non-empty array");
    return;
  }
  const ids = new Set();
  criteria.forEach((c, i) => {
    const at = `criteria[${i}]`;
    if (!c || typeof c !== "object") return errors.push(`${at} must be an object`);
    if (typeof c.id !== "string" || !c.id) errors.push(`${at}.id must be a non-empty string`);
    else if (ids.has(c.id)) errors.push(`${at}.id "${c.id}" is duplicated`);
    else ids.add(c.id);
    if (typeof c.name !== "string" || !c.name) errors.push(`${at}.name must be a non-empty string`);
    if (!isNumeric(c.weight)) errors.push(`${at}.weight must be a number`);
    if (!c.levels || typeof c.levels !== "object" || Array.isArray(c.levels) || !Object.keys(c.levels).length) {
      errors.push(`${at}.levels must be a non-empty object of level -> description`);
    } else {
      for (const [level, desc] of Object.entries(c.levels)) {
        if (!isNumeric(level)) errors.push(`${at}.levels key "${level}" must be numeric`);
        if (typeof desc !== "string") errors.push(`${at}.levels["${level}"] must be a string`);
      }
    }
  });
}

export function validateLevelTitles(levelTitles, errors) {
  if (levelTitles === undefined) return;
  if (!levelTitles || typeof levelTitles !== "object" || Array.isArray(levelTitles)) {
    errors.push("levelTitles must be an object of level -> title");
    return;
  }
  for (const [level, title] of Object.entries(levelTitles)) {
    if (!isNumeric(level)) errors.push(`levelTitles key "${level}" must be numeric`);
    if (typeof title !== "string") errors.push(`levelTitles["${level}"] must be a string`);
  }
}

export function validateGradingSchedule(schedule, errors) {
  if (schedule === undefined) return;
  if (!Array.isArray(schedule)) {
    errors.push("gradingSchedule must be an array");
    return;
  }
  schedule.forEach((item, i) => {
    const at = `gradingSchedule[${i}]`;
    if (!item || typeof item.grade !== "string") errors.push(`${at}.grade must be a string`);
    if (!Array.isArray(item?.range) || item.range.length !== 2 || !item.range.every(isNumeric)) {
      errors.push(`${at}.range must be [min, max] numbers`);
    }
  });
}

/**
 * Validate and normalize a rubric payload.
 * Returns { value, errors }. `value` is only meaningful when errors is empty.
 */
export function parseRubric(body, { slug: slugFromPath } = {}) {
  const errors = [];
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { value: null, errors: ["body must be a JSON object"] };
  }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title) errors.push("title must be a non-empty string");

  const slug = slugFromPath ?? (body.slug ? String(body.slug) : slugify(title));
  if (!SLUG_PATTERN.test(slug)) {
    errors.push("slug must be lowercase letters, digits and single hyphens (e.g. 'thesis-2026')");
  }

  validateCriteria(body.criteria, errors);
  validateLevelTitles(body.levelTitles, errors);
  validateGradingSchedule(body.gradingSchedule, errors);

  const value = {
    slug,
    title,
    description: typeof body.description === "string" ? body.description : "",
    levelTitles: body.levelTitles ?? {},
    criteria: body.criteria,
    gradingSchedule: body.gradingSchedule ?? [],
  };
  return { value, errors };
}

/**
 * Validate and normalize an assessment's configuration: the rubric and grading
 * schedule edited in the app's settings panel, plus the assessment name.
 * Scores and comments are not part of it and stay in the browser.
 */
export function parseAssessmentConfig(body, { slug }) {
  const errors = [];
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { value: null, errors: ["body must be a JSON object"] };
  }
  if (!SLUG_PATTERN.test(slug)) errors.push("assessment slug is invalid");

  const rubric = body.rubric;
  if (!rubric || typeof rubric !== "object" || Array.isArray(rubric)) {
    errors.push("rubric must be an object with criteria and levelTitles");
  } else {
    validateCriteria(rubric.criteria, errors);
    validateLevelTitles(rubric.levelTitles, errors);
  }
  if (body.gradingSchedule === undefined) errors.push("gradingSchedule is required");
  validateGradingSchedule(body.gradingSchedule, errors);

  const assessmentName = body.assessmentName ?? "";
  if (typeof assessmentName !== "string" || assessmentName.length > 200) {
    errors.push("assessmentName must be a string of at most 200 characters");
  }
  const rubricSlug = body.rubricSlug ?? "";
  if (typeof rubricSlug !== "string" || (rubricSlug && !SLUG_PATTERN.test(rubricSlug))) {
    errors.push("rubricSlug must be empty or a valid slug");
  }

  const value = {
    slug,
    assessmentName,
    rubricSlug,
    rubric: { criteria: rubric?.criteria, levelTitles: rubric?.levelTitles ?? {} },
    gradingSchedule: body.gradingSchedule,
  };
  return { value, errors };
}
