'use strict';

require('dotenv').config();

const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

async function main() {
  const name = String(process.env.ADMIN_NAME || '').trim().slice(0, 100);
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || '');
  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 16 || password.length > 128) {
    throw new Error('Set ADMIN_NAME, ADMIN_EMAIL, and an ADMIN_PASSWORD of 16 to 128 characters in .env before running this command.');
  }

  const pool = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    database: process.env.DB_NAME || 'indflixs_ott',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    waitForConnections: true,
    connectionLimit: 2,
    charset: 'utf8mb4'
  });

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const [existing] = await pool.execute('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
    let userId;
    if (existing[0]) {
      userId = existing[0].id;
      await pool.execute('UPDATE users SET full_name = ?, password_hash = ?, role = \'admin\' WHERE id = ?', [name, passwordHash, userId]);
      console.log('Administrator account updated for ' + email + '.');
    } else {
      const [result] = await pool.execute('INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, \'admin\')', [name, email, passwordHash]);
      userId = result.insertId;
      await pool.execute('INSERT INTO profiles (user_id, name, avatar_theme, is_kids) VALUES (?, ?, \'gold\', FALSE)', [userId, name.split(/\s+/)[0]]);
      console.log('Administrator account created for ' + email + '.');
    }
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error.message || 'Administrator setup failed.');
  process.exitCode = 1;
});
