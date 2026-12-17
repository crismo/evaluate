# Evaluate

A small tool for dynamic rubrics outside of a LMS.
All data is localy stored. 

I am using this project as a experiment for doing AI suported development.

## Server

Small Node backend that stores rubrics and serves them by slug.
Rubrics are kept in `data/rubrics.json` (git-ignored). The frontend lives in `public/`.

```sh
npm run seed     # import public/rubric.json + public/grading-schedule.json as slug "default"
npm start        # http://localhost:3000 (PORT env var to change)
```

The server uses Node's built-in `http` module (Node 20 or newer) and has no dependencies, so there is no `npm install` step.

To run it with pm2:

```sh
pm2 start ecosystem.config.cjs   # Node with --max-old-space-size=32
pm2 save
```

The server also serves the frontend from `public/`, so http://localhost:3000/ opens the app.
Open `http://localhost:3000/?rubric=<slug>` to grade with a rubric stored on the server.

### API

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
