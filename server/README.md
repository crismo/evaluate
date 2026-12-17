# Evaluate server

Small Express backend that stores rubrics and serves them by slug.
Rubrics are kept in `data/rubrics.json` (git-ignored).

```sh
cd server
npm install
npm run seed     # import ../rubric.json + ../grading-schedule.json as slug "default"
npm start        # http://localhost:3000 (PORT env var to change)
```

The server also serves the existing frontend from the project root,
so http://localhost:3000/ opens `index.html`.

## API

| Method | Path                  | What it does                                         |
|--------|-----------------------|------------------------------------------------------|
| GET    | `/api/rubrics`        | List rubrics (slug, title, description, counts)      |
| GET    | `/api/rubrics/:slug`  | Fetch one full rubric                                |
| POST   | `/api/rubrics`        | Create; slug from `slug` or derived from `title`. 409 if taken |
| PUT    | `/api/rubrics/:slug`  | Create or replace the rubric at that slug            |
| DELETE | `/api/rubrics/:slug`  | Delete                                               |

Rubric shape (same as `rubric.json`, plus metadata and the grading schedule):

```json
{
  "slug": "thesis-2026",
  "title": "Thesis 2026",
  "description": "optional",
  "levelTitles": { "0": "Unacceptable (F)", "4": "Excellent (A)" },
  "criteria": [
    { "id": "problem-definition", "name": "Problem Definition", "weight": 10,
      "levels": { "0": "...", "4": "..." } }
  ],
  "gradingSchedule": [ { "grade": "A", "range": [89, 100] } ]
}
```

Slugs are lowercase letters, digits and single hyphens.
