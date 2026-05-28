require('dotenv').config();
const { db } = require('../config/db');

async function check() {
  try {
    const [drafts] = await db.query('SELECT id, status, temple_id, aarti_id FROM aarti_drafts ORDER BY id DESC LIMIT 10');
    console.log('--- LATEST 10 DRAFTS ---');
    console.log(drafts);

    const [schedules] = await db.query('SELECT id, status, temple_id, aarti_name, is_deleted, published_status FROM aarti_schedules ORDER BY id DESC LIMIT 10');
    console.log('--- LATEST 10 SCHEDULES ---');
    console.log(schedules);
    
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

check();
