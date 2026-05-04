require('dotenv').config();
const mysql = require('mysql2/promise');

async function test() {
  try {
    const conn = await mysql.createConnection({
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD
    });
    console.log('CONNECTED TO MYSQL');
    await conn.query('CREATE DATABASE IF NOT EXISTS `' + process.env.DB_NAME + '`');
    console.log('DATABASE ENSURED');
    await conn.end();
  } catch (err) {
    console.error('CONNECTION FAILED:', err.message);
  }
}
test();
