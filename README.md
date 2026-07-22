# Student Management & Attendance System

Simple college student management and attendance web app using Node.js, Express and PostgreSQL.

## Features
- Manage students (CRUD) via REST API
- Mark and view attendance (single and bulk)
- Simple static front-end pages for basic interactions

## Prerequisites
- Node.js (16+)
- npm
- PostgreSQL server

## Quick setup
1. Install dependencies:

```bash
npm install
```

2. Create a PostgreSQL database (example using default `postgres` user):

```bash
# adjust user/host/port as needed
psql -U postgres -c "CREATE DATABASE student_management;"
```

3. Create a `.env` file in the project root to configure the DB connection (optional — defaults shown):

```
DB_HOST=localhost
DB_PORT=5432
DB_NAME=student_management
DB_USER=postgres
DB_PASSWORD=postgres
PORT=3000
```

4. Start the server (dev with auto-reload):

```bash
npm run dev   # uses nodemon
# or
npm start
```

The server will run at http://localhost:3000 by default.

On first start the app runs the SQL in [sql/schema.sql](sql/schema.sql) to create the required tables.

## Useful files
- [server.js](server.js) — app entry, routes and API endpoints
- [src/db.js](src/db.js) — PostgreSQL Pool and `initDatabase()` (reads `sql/schema.sql`)
- [sql/schema.sql](sql/schema.sql) — database schema (tables: `students`, `attendance`)
- [package.json](package.json) — scripts and dependencies
- `src/public/` — static front-end pages (index, student form, attendance UI)

## API (short)
- GET `/api/students` — list students (supports `?search=`)
- GET `/api/students/:id` — student details
- POST `/api/students` — create student
- PUT `/api/students/:id` — update student
- DELETE `/api/students/:id` — delete student
- GET `/api/attendance` — attendance for a date
- POST `/api/attendance` — mark single attendance
- POST `/api/attendance/bulk` — bulk attendance

## Notes
- The app expects the target database to exist; `initDatabase()` creates the tables but does not create the database itself.
- Use environment variables to secure credentials; `.env` is listed in `.gitignore`.

