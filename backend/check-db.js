const { db } = require('./config/db');

async function check() {
  const [users] = await db.query('SELECT * FROM users');
  console.log(users);
  process.exit(0);
}

check();
