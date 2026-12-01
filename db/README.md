# INDFLIXS Database Files

Use these files when you want a separate database backup or upload.

- `schema.sql`: SQL table structure only.
- `seed.sql`: starter SQL data only.
- `mongodb/*.json`: separate MongoDB collection JSON files.
- `upload-to-mongodb.js`: uploads the current `database.json` into MongoDB.

MongoDB upload:

```powershell
copy .env.example .env
notepad .env
node db/upload-to-mongodb.js
npm start
```

Required `.env` values:

```text
MONGODB_URI=mongodb://127.0.0.1:27017
MONGODB_DB=vglopixs
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-gmail-app-password
SMTP_FROM="INDFLIXS <your-email@gmail.com>"
```

For Gmail, create an app password in Google Account security settings. Normal Gmail password will not work.
