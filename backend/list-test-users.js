require('dotenv').config();
const { db } = require('./config/db');

async function main() {
  const [rows] = await db.query(
    "SELECT id, email, role FROM users WHERE role IN ('admin','super_admin','trustee','operator') AND is_active = 1 LIMIT 15"
  );
  rows.forEach(u => console.log(JSON.stringify(u)));
  process.exit(0);
}
main().catch(e => { console.error(e.message); process.exit(1); });
