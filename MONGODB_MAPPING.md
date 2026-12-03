# INDFLIXS MongoDB Mapping

Use `database.sql` as the relational backup and map these tables to MongoDB collections later:

- `users` -> `users`
- `plans` -> `plans`
- `titles` -> `titles`
- `subscriptions` -> `subscriptions`
- `watchlist` -> `watchlist`

Suggested title document:

```json
{
  "_id": "title_city_hearts",
  "title": "City Hearts",
  "type": "romance",
  "category": "romance",
  "description": "Modern romance stream",
  "posterUrl": "/uploads/poster.jpg",
  "trailerUrl": "https://www.youtube.com/embed/dQw4w9WgXcQ",
  "videoUrl": "/uploads/movie.mp4",
  "isPremium": true,
  "createdAt": "2026-05-08T00:00:00.000Z"
}
```

Run backend:

```bash
npm install
npm start
```

MongoDB/email setup:

Copy `.env.example` to `.env`, then fill in your real MongoDB and SMTP values. You can also set the values directly in PowerShell:

```bash
set MONGODB_URI=mongodb://127.0.0.1:27017
set MONGODB_DB=vglopixs
set SMTP_HOST=smtp.gmail.com
set SMTP_PORT=587
set SMTP_SECURE=false
set SMTP_USER=your-email@gmail.com
set SMTP_PASS=your-app-password
set "SMTP_FROM=INDFLIXS <your-email@gmail.com>"
npm start
```

If `MONGODB_URI` is not set, the backend keeps using `database.json` so local demos still run.

API base URL:

```text
http://localhost:3000/api
```
