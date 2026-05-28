require('dotenv').config({ path: '../.env' });
const { db } = require('../config/db');

async function check() {
  try {
    // 1. Latest aarti_drafts with their status
    const [drafts] = await db.query(`
      SELECT d.id, d.status, d.temple_id, d.aarti_id, d.request_id,
             t.name AS temple_name
      FROM aarti_drafts d
      LEFT JOIN temples t ON t.id = d.temple_id
      ORDER BY d.id DESC LIMIT 10
    `);
    console.log('\n--- LATEST 10 DRAFTS ---');
    console.table(drafts);

    // 2. Latest aarti_schedules with ALL relevant columns
    const [schedules] = await db.query(`
      SELECT id, temple_id, aarti_name, status, is_deleted,
             published_status, published_by, published_at,
             created_at
      FROM aarti_schedules
      ORDER BY id DESC LIMIT 15
    `);
    console.log('\n--- LATEST 15 SCHEDULES ---');
    console.table(schedules);

    // 3. What getByTemple() would actually return for each temple
    const [temples] = await db.query('SELECT id, name FROM temples');
    for (const temple of temples) {
      const [active] = await db.query(
        'SELECT id, aarti_name, status, is_deleted, published_status FROM aarti_schedules WHERE temple_id = ? AND status = "active" AND is_deleted = FALSE',
        [temple.id]
      );
      console.log(`\n--- LIVE SCHEDULE for Temple #${temple.id} (${temple.name}) ---`);
      if (active.length === 0) {
        console.log('  (none returned by getByTemple query)');
      } else {
        console.table(active);
      }
    }

    // 4. APPROVED drafts cross-referenced with their aarti_schedules record
    const [approvedDrafts] = await db.query(`
      SELECT d.id AS draft_id, d.status AS draft_status, d.aarti_id,
             s.id AS schedule_id, s.aarti_name, s.status AS schedule_status,
             s.is_deleted, s.published_status
      FROM aarti_drafts d
      LEFT JOIN aarti_schedules s ON s.id = d.aarti_id
      WHERE d.status = 'APPROVED'
      ORDER BY d.id DESC LIMIT 10
    `);
    console.log('\n--- APPROVED DRAFTS vs SCHEDULE RECORDS ---');
    if (approvedDrafts.length === 0) {
      console.log('  (no APPROVED drafts found)');
    } else {
      console.table(approvedDrafts);
    }

    process.exit(0);
  } catch (err) {
    console.error('DB check error:', err.message);
    process.exit(1);
  }
}

check();
