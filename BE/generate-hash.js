const bcrypt = require('bcrypt');

async function generateHashes() {
  const password = 'Test@123'; // Use same password for all test accounts
  const hash = await bcrypt.hash(password, 10);
  console.log('Password:', password);
  console.log('Hash:', hash);
  console.log('\nReplace in init.sql with this hash');
}

generateHashes();