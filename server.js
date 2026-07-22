const express = require("express");
const path = require("path");
const { pool, initDatabase } = require("./src/db");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "src/public")));

/* ── HTML Page Routes ──────────────────────────────────────── */

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "src/public/index.html"));
});

app.get("/students/new", (req, res) => {
  res.sendFile(path.join(__dirname, "src/public/student-form.html"));
});

app.get("/attendance/mark", (req, res) => {
  res.sendFile(path.join(__dirname, "src/public/attendance.html"));
});

/* ── Student API ───────────────────────────────────────────── */

app.get("/api/students", async (req, res) => {
  const search = (req.query.search || "").trim();
  try {
    const query = search
      ? {
          text: `SELECT id, full_name, email, phone, department, year_level, created_at
                 FROM students
                 WHERE full_name ILIKE $1 OR email ILIKE $1 OR department ILIKE $1
                 ORDER BY full_name`,
          values: [`%${search}%`]
        }
      : {
          text: `SELECT id, full_name, email, phone, department, year_level, created_at
                 FROM students ORDER BY full_name`,
          values: []
        };
    const { rows } = await pool.query(query);
    res.json({ students: rows });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/students/:id", async (req, res) => {
  try {
    const { rows } = await pool.query("SELECT * FROM students WHERE id = $1", [Number(req.params.id)]);
    if (!rows.length) return res.status(404).json({ error: "Student not found" });
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/students", async (req, res) => {
  const { full_name, email, phone, department, year_level } = req.body;
  try {
    const { rows } = await pool.query(
      `INSERT INTO students (full_name, email, phone, department, year_level)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [full_name, email, phone, department, Number(year_level)]
    );
    res.status(201).json(rows[0]);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.put("/api/students/:id", async (req, res) => {
  const id = Number(req.params.id);
  const { full_name, email, phone, department, year_level } = req.body;
  try {
    const result = await pool.query(
      `UPDATE students SET full_name=$1, email=$2, phone=$3, department=$4, year_level=$5
       WHERE id=$6 RETURNING *`,
      [full_name, email, phone, department, Number(year_level), id]
    );
    if (!result.rowCount) return res.status(404).json({ error: "Student not found" });
    res.json(result.rows[0]);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.delete("/api/students/:id", async (req, res) => {
  try {
    const result = await pool.query("DELETE FROM students WHERE id = $1", [Number(req.params.id)]);
    if (!result.rowCount) return res.status(404).json({ error: "Student not found" });
    res.json({ message: "Student deleted" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/* ── Attendance API ────────────────────────────────────────── */

// Get attendance for a specific date (defaults to today)
app.get("/api/attendance", async (req, res) => {
  const date = req.query.date || new Date().toISOString().slice(0, 10);
  try {
    const { rows } = await pool.query(
      `SELECT s.id AS student_id, s.full_name, s.department, s.year_level,
              a.id AS attendance_id, a.status, a.date
       FROM students s
       LEFT JOIN attendance a ON a.student_id = s.id AND a.date = $1
       ORDER BY s.full_name`,
      [date]
    );
    res.json({ date, records: rows });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get attendance summary (stats)
app.get("/api/attendance/summary", async (req, res) => {
  const date = req.query.date || new Date().toISOString().slice(0, 10);
  try {
    const totalRes = await pool.query("SELECT COUNT(*) FROM students");
    const presentRes = await pool.query(
      "SELECT COUNT(*) FROM attendance WHERE date = $1 AND status = 'present'", [date]
    );
    const absentRes = await pool.query(
      "SELECT COUNT(*) FROM attendance WHERE date = $1 AND status = 'absent'", [date]
    );
    const lateRes = await pool.query(
      "SELECT COUNT(*) FROM attendance WHERE date = $1 AND status = 'late'", [date]
    );

    const total = parseInt(totalRes.rows[0].count);
    const present = parseInt(presentRes.rows[0].count);
    const absent = parseInt(absentRes.rows[0].count);
    const late = parseInt(lateRes.rows[0].count);
    const unmarked = total - present - absent - late;

    res.json({ date, total, present, absent, late, unmarked });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get attendance history for a student
app.get("/api/attendance/student/:id", async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT a.*, s.full_name FROM attendance a
       JOIN students s ON s.id = a.student_id
       WHERE a.student_id = $1
       ORDER BY a.date DESC LIMIT 30`,
      [Number(req.params.id)]
    );
    res.json({ records: rows });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Mark attendance (single student)
app.post("/api/attendance", async (req, res) => {
  const { student_id, date, status } = req.body;
  const attDate = date || new Date().toISOString().slice(0, 10);
  try {
    const { rows } = await pool.query(
      `INSERT INTO attendance (student_id, date, status)
       VALUES ($1, $2, $3)
       ON CONFLICT (student_id, date) DO UPDATE SET status = $3
       RETURNING *`,
      [Number(student_id), attDate, status]
    );
    res.status(201).json(rows[0]);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Bulk mark attendance
app.post("/api/attendance/bulk", async (req, res) => {
  const { date, records } = req.body; // records = [{ student_id, status }, ...]
  const attDate = date || new Date().toISOString().slice(0, 10);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const rec of records) {
      await client.query(
        `INSERT INTO attendance (student_id, date, status)
         VALUES ($1, $2, $3)
         ON CONFLICT (student_id, date) DO UPDATE SET status = $3`,
        [Number(rec.student_id), attDate, rec.status]
      );
    }
    await client.query("COMMIT");
    res.json({ message: `Attendance saved for ${records.length} students`, date: attDate });
  } catch (error) {
    await client.query("ROLLBACK");
    res.status(400).json({ error: error.message });
  } finally {
    client.release();
  }
});

/* ── 404 ───────────────────────────────────────────────────── */
app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, "src/public/message.html"));
});

/* ── Start ─────────────────────────────────────────────────── */
(async () => {
  try {
    await initDatabase();
    app.listen(PORT, () => {
      console.log(`Student Attendance System running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Failed to initialize:", error.message);
    process.exit(1);
  }
})();
