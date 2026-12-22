/** Public (no-login) routes used by the employee interface. */
const express = require("express");
const { db, getCurrentCampaign } = require("../db");

const router = express.Router();

/** GET /api/teams — list the teams. */
router.get("/teams", (_req, res) => {
  const teams = db.prepare("SELECT id, name FROM teams ORDER BY name").all();
  res.json(teams);
});

/** GET /api/campaign/current — the active installation campaign. */
router.get("/campaign/current", (_req, res) => {
  res.json(getCurrentCampaign());
});

/**
 * GET /api/employees?team=Chennai
 * Returns the team's employees with their completion status for the
 * current campaign, so an employee can find and select their own name.
 */
router.get("/employees", (req, res) => {
  const teamName = req.query.team;
  if (!teamName) return res.status(400).json({ error: "team is required" });

  const team = db.prepare("SELECT id FROM teams WHERE name = ?").get(teamName);
  if (!team) return res.status(404).json({ error: "Unknown team" });

  const campaign = getCurrentCampaign();
  const rows = db
    .prepare(
      `SELECT e.id, e.name, e.emp_code,
              i.completed_at AS completedAt,
              CASE WHEN i.id IS NOT NULL THEN 1 ELSE 0 END AS completed
       FROM employees e
       LEFT JOIN installations i
         ON i.employee_id = e.id AND i.campaign_id = ?
       WHERE e.team_id = ?
       ORDER BY e.name COLLATE NOCASE`
    )
    .all(campaign.id, team.id);

  res.json(
    rows.map((r) => ({
      id: r.id,
      name: r.name,
      empCode: r.emp_code,
      completed: !!r.completed,
      completedAt: r.completedAt,
    }))
  );
});

/**
 * POST /api/status  { employeeId }
 * Marks the employee's installation as completed for the current campaign.
 * Duplicate submissions for the same employee + campaign are rejected.
 */
router.post("/status", (req, res) => {
  const employeeId = Number(req.body.employeeId);
  if (!employeeId) return res.status(400).json({ error: "employeeId is required" });

  const employee = db
    .prepare("SELECT id, name FROM employees WHERE id = ?")
    .get(employeeId);
  if (!employee) return res.status(404).json({ error: "Employee not found" });

  const campaign = getCurrentCampaign();

  const existing = db
    .prepare(
      "SELECT completed_at FROM installations WHERE employee_id = ? AND campaign_id = ?"
    )
    .get(employeeId, campaign.id);

  if (existing) {
    return res.status(409).json({
      error: "Already submitted",
      message: `${employee.name} has already been marked as completed.`,
      completedAt: existing.completed_at,
    });
  }

  const info = db
    .prepare(
      "INSERT INTO installations (employee_id, campaign_id) VALUES (?, ?)"
    )
    .run(employeeId, campaign.id);

  const saved = db
    .prepare("SELECT completed_at FROM installations WHERE id = ?")
    .get(info.lastInsertRowid);

  res.json({
    ok: true,
    message: `Thank you, ${employee.name}! Installation marked as completed.`,
    completedAt: saved.completed_at,
  });
});

module.exports = router;
