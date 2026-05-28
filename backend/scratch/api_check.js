const fetch = require('node-fetch'); // wait, node-fetch might not be installed, we can use global fetch in Node 18+ or require HTTP. Let's use global fetch.

async function check() {
  try {
    const res = await fetch('http://localhost:5000/api/aarti/temple/99988');
    const data = await res.json();
    console.log('--- GET /api/aarti/temple/99988 ---');
    console.log(JSON.stringify(data, null, 2));
  } catch (err) {
    console.error(err);
  }
}

check();
