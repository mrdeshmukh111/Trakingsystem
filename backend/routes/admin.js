/** Admin routes (password-protected) for the IT Head dashboard. */
const express = require("express");
const multer = require("multer");
const xlsx = require("xlsx");
const { db, getCurrentCampaign } = require("../db");
const { signAdminToken, requireAdmin } = require("../auth");

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

/* ----------------------------- Auth ----------------------------- */

/** POST /api/admin/login { password } */
router.post("/login", (req, res) => {
  const { password } = req.body || {};
  const expected = process.env.ADMIN_PASSWORD || "admin123";
  if (!password || password !== expected) {
    return res.status(401).json({ error: "Incorrect password" });
  }
  res.json({ token: signAdminToken() });
});

// Everything below this line requires a valid admin token.
router.use(requireAdmin);

/* --------------------------- Dashboard -------------------------- */

/** GET /api/admin/stats — totals / completed / pending per team + overall. */
router.get("/stats", (_req, res) => {
  const campaign = getCurrentCampaign();
  const teams = db.prepare("SELECT id, name FROM teams ORDER BY name").all();

  const perTeam = teams.map((t) => {
    const total = db
      .prepare("SELECT COUNT(*) AS c FROM employees WHERE team_id = ?")
      .get(t.id).c;
    const completed = db
      .prepare(
        `SELECT COUNT(*) AS c FROM installations i
         JOIN employees e ON e.id = i.employee_id
         WHERE e.team_id = ? AND i.campaign_id = ?`
      )
      .get(t.id, campaign.id).c;
    return {
      team: t.name,
      total,
      completed,
      pending: total - completed,
      percent: total ? Math.round((completed / total) * 100) : 0,
    };
  });

  const total = perTeam.reduce((s, x) => s + x.total, 0);
  const completed = perTeam.reduce((s, x) => s + x.completed, 0);

  res.json({
    campaign,
    perTeam,
    overall: {
      total,
      completed,
      pending: total - completed,
      percent: total ? Math.round((completed / total) * 100) : 0,
    },
  });
});

/**
 * GET /api/admin/employees?team=&date=&status=
 * Employee-wise completion status for the current campaign, with filters.
 */
router.get("/employees", (req, res) => {
  const { team, date, status } = req.query;
  const campaign = getCurrentCampaign();

  const where = ["1=1"];
  const params = [campaign.id];
  if (team) {
    where.push("t.name = ?");
    params.push(team);
  }

  let rows = db
    .prepare(
      `SELECT e.id, e.name, e.emp_code AS empCode, t.name AS team,
              i.completed_at AS completedAt,
              CASE WHEN i.id IS NOT NULL THEN 1 ELSE 0 END AS completed
       FROM employees e
       JOIN teams t ON t.id = e.team_id
       LEFT JOIN installations i
         ON i.employee_id = e.id AND i.campaign_id = ?
       WHERE ${where.join(" AND ")}
       ORDER BY t.name, e.name COLLATE NOCASE`
    )
    .all(...params);

  rows = rows.map((r) => ({ ...r, completed: !!r.completed }));

  if (date) rows = rows.filter((r) => (r.completedAt || "").startsWith(date));
  if (status === "completed") rows = rows.filter((r) => r.completed);
  if (status === "pending") rows = rows.filter((r) => !r.completed);

  res.json(rows);
});

/** GET /api/admin/history — date-wise completed counts for current campaign. */
router.get("/history", (_req, res) => {
  const campaign = getCurrentCampaign();
  const rows = db
    .prepare(
      `SELECT date(i.completed_at) AS date, t.name AS team, COUNT(*) AS completed
       FROM installations i
       JOIN employees e ON e.id = i.employee_id
       JOIN teams t ON t.id = e.team_id
       WHERE i.campaign_id = ?
       GROUP BY date(i.completed_at), t.name
       ORDER BY date DESC`
    )
    .all(campaign.id);
  res.json(rows);
});

/* ----------------------- Employee management -------------------- */

/** POST /api/admin/employees { team, name, empCode } */
router.post("/employees", (req, res) => {
  const { team, name, empCode } = req.body || {};
  if (!team || !name) return res.status(400).json({ error: "team and name are required" });
  const t = db.prepare("SELECT id FROM teams WHERE name = ?").get(team);
  if (!t) return res.status(404).json({ error: "Unknown team" });
  try {
    const info = db
      .prepare("INSERT INTO employees (team_id, name, emp_code) VALUES (?, ?, ?)")
      .run(t.id, name.trim(), empCode ? String(empCode).trim() : null);
    res.json({ ok: true, id: info.lastInsertRowid });
  } catch (e) {
    if (String(e.message).includes("UNIQUE"))
      return res.status(409).json({ error: "That name already exists in this team" });
    throw e;
  }
});

/** PUT /api/admin/employees/:id { name, empCode } */
router.put("/employees/:id", (req, res) => {
  const { name, empCode } = req.body || {};
  const id = Number(req.params.id);
  if (!name) return res.status(400).json({ error: "name is required" });
  const emp = db.prepare("SELECT id FROM employees WHERE id = ?").get(id);
  if (!emp) return res.status(404).json({ error: "Employee not found" });
  try {
    db.prepare("UPDATE employees SET name = ?, emp_code = ? WHERE id = ?").run(
      name.trim(),
      empCode ? String(empCode).trim() : null,
      id
    );
    res.json({ ok: true });
  } catch (e) {
    if (String(e.message).includes("UNIQUE"))
      return res.status(409).json({ error: "That name already exists in this team" });
    throw e;
  }
});

/** DELETE /api/admin/employees/:id */
router.delete("/employees/:id", (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare("DELETE FROM employees WHERE id = ?").run(id);
  if (!info.changes) return res.status(404).json({ error: "Employee not found" });
  res.json({ ok: true });
});

/* ------------------------- Bulk upload -------------------------- */

/**
 * POST /api/admin/upload  (multipart/form-data)
 *   fields: team   file: file (.csv / .xlsx / .xls)
 * Adds employees in bulk. Existing names in the team are skipped (not duplicated).
 */
router.post("/upload", upload.single("file"), (req, res) => {
  const team = req.body.team;
  if (!team) return res.status(400).json({ error: "team is required" });
  if (!req.file) return res.status(400).json({ error: "file is required" });

  const t = db.prepare("SELECT id FROM teams WHERE name = ?").get(team);
  if (!t) return res.status(404).json({ error: "Unknown team" });

  let aoa;
  try {
    const wb = xlsx.read(req.file.buffer, { type: "buffer" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    aoa = xlsx.utils.sheet_to_json(ws, { header: 1, blankrows: false, defval: "" });
  } catch (e) {
    return res.status(400).json({ error: "Could not read the file. Use CSV or Excel." });
  }
  if (!aoa.length) return res.status(400).json({ error: "The file is empty" });

  // Detect a header row that contains a "name" column.
  const first = aoa[0].map((c) => String(c).toLowerCase().trim());
  const hasHeader = first.some((c) => c.includes("name"));
  let nameIdx = 0;
  let codeIdx = null;
  let dataRows = aoa;
  if (hasHeader) {
    nameIdx = first.findIndex((c) => c.includes("name"));
    codeIdx = first.findIndex((c) => c.includes("code") || c === "id" || c.includes("emp"));
    if (codeIdx === nameIdx) codeIdx = null;
    dataRows = aoa.slice(1);
  } else if (aoa[0].length > 1) {
    codeIdx = 1;
  }

  const insert = db.prepare(
    "INSERT OR IGNORE INTO employees (team_id, name, emp_code) VALUES (?, ?, ?)"
  );
  let added = 0;
  let skipped = 0;
  const tx = db.transaction((rows) => {
    for (const row of rows) {
      const name = String(row[nameIdx] ?? "").trim();
      if (!name) continue;
      const code = codeIdx != null ? String(row[codeIdx] ?? "").trim() || null : null;
      const info = insert.run(t.id, name, code);
      if (info.changes) added++;
      else skipped++;
    }
  });
  tx(dataRows);

  res.json({ ok: true, added, skipped, message: `${added} added, ${skipped} skipped (already existed).` });
});

/* --------------------------- Export ----------------------------- */

/** GET /api/admin/export?format=csv|xlsx&team=&date= — download a report. */
router.get("/export", (req, res) => {
  const { format = "xlsx", team, date } = req.query;
  const campaign = getCurrentCampaign();

  const params = [campaign.id];
  let sql = `SELECT t.name AS Team, e.name AS Employee, e.emp_code AS "Emp Code",
                    CASE WHEN i.id IS NOT NULL THEN 'Completed' ELSE 'Pending' END AS Status,
                    i.completed_at AS "Completed At"
             FROM employees e
             JOIN teams t ON t.id = e.team_id
             LEFT JOIN installations i ON i.employee_id = e.id AND i.campaign_id = ?`;
  const where = [];
  if (team) { where.push("t.name = ?"); params.push(team); }
  if (where.length) sql += " WHERE " + where.join(" AND ");
  sql += " ORDER BY t.name, e.name COLLATE NOCASE";

  let rows = db.prepare(sql).all(...params);
  if (date) rows = rows.filter((r) => (r["Completed At"] || "").startsWith(date));

  const ws = xlsx.utils.json_to_sheet(
    rows.length ? rows : [{ Team: "", Employee: "", "Emp Code": "", Status: "", "Completed At": "" }]
  );
  const wb = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(wb, ws, "Report");

  const stamp = new Date().toISOString().slice(0, 10);
  if (format === "csv") {
    const csv = xlsx.utils.sheet_to_csv(ws);
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="report_${stamp}.csv"`);
    return res.send(csv);
  }
  const buf = xlsx.write(wb, { type: "buffer", bookType: "xlsx" });
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="report_${stamp}.xlsx"`);
  res.send(buf);
});

/* --------------------- Campaign reset --------------------------- */

/**
 * POST /api/admin/reset { name, toolName }
 * Starts a NEW installation campaign. Employee records are kept; only the
 * completion tracking starts fresh (old records remain as history).
 */
router.post("/reset", (req, res) => {
  const name = (req.body?.name || "").trim() || `Campaign ${new Date().toISOString().slice(0, 10)}`;
  const toolName = (req.body?.toolName || "").trim() || "IT Tool";
  const tx = db.transaction(() => {
    db.prepare("UPDATE campaigns SET is_current = 0").run();
    const info = db
      .prepare("INSERT INTO campaigns (name, tool_name, is_current) VALUES (?, ?, 1)")
      .run(name, toolName);
    return info.lastInsertRowid;
  });
  const id = tx();
  res.json({ ok: true, campaign: db.prepare("SELECT * FROM campaigns WHERE id = ?").get(id) });
});

module.exports = router;
