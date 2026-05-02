const mysql = require('mysql2/promise');
async function testDb() {
  const passwordsToTest = ['', 'root', 'password', '123456'];
  for (const p of passwordsToTest) {
    try {
      console.log(`Testing password '${p}'...`);
      const connection = await mysql.createConnection({
        host: 'localhost',
        user: 'root',
        password: p
      });
      console.log(`SUCCESS with password: '${p}'`);
      await connection.end();
      return p;
    } catch (e) {
      console.log(`Failed with password: '${p}' - ${e.message}`);
    }
  }
}
testDb();
