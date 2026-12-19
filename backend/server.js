const path = require('path');
const express = require('express');
const {
  ENV,
  DB_NAME,
  initDatabase,
  getPool,
  isDatabaseSeeded,
  loadStoreFromDB,
  saveStoreToDB
} = require('./db');

const app = express();
const PORT = Number(ENV.PORT || 3000);
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');

let dbReady = false;
let dbError = '';

app.use(express.json({ limit: '15mb' }));

// รองรับการเชื่อมต่อจากทั้ง http://localhost:3000 และเปิดไฟล์หน้าเว็บตรงๆ
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// เปิดให้หน้าเว็บ (frontend) เข้าใช้งานได้จาก http://localhost:3000
app.use(express.static(FRONTEND_DIR));

async function ensureDbConnected() {
  if (dbReady && getPool()) return true;
  try {
    await initDatabase();
    dbReady = true;
    dbError = '';
    return true;
  } catch (err) {
    dbReady = false;
    dbError = err.message || String(err);
    return false;
  }
}

// 1. ตรวจสอบสถานะการเชื่อมต่อฐานข้อมูล MySQL (XAMPP)
app.get('/api/health', async (req, res) => {
  const ok = await ensureDbConnected();
  if (!ok) {
    return res.status(503).json({
      ok: false,
      database: DB_NAME,
      message: 'ยังไม่ได้เปิด MySQL ใน XAMPP กรุณากด Start ที่ช่อง MySQL แล้วลองใหม่',
      error: dbError
    });
  }
  const seeded = await isDatabaseSeeded();
  res.json({ ok: true, database: DB_NAME, runtime: ENV.DB_RUNTIME || 'XAMPP', seeded });
});

// 2. โหลดข้อมูลทั้งหมดของร้านจากฐานข้อมูล MySQL
app.get('/api/state', async (req, res) => {
  try {
    const ok = await ensureDbConnected();
    if (!ok) {
      return res.status(503).json({ ok: false, error: dbError });
    }
    const seeded = await isDatabaseSeeded();
    if (!seeded) {
      return res.json({ ok: true, runtime: ENV.DB_RUNTIME || 'XAMPP', seeded: false, data: null });
    }
    const data = await loadStoreFromDB();
    res.json({ ok: true, runtime: ENV.DB_RUNTIME || 'XAMPP', seeded: true, data });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 3. บันทึกข้อมูลร้านทั้งหมดลงฐานข้อมูล MySQL (15 ตาราง)
app.put('/api/state', async (req, res) => {
  try {
    const ok = await ensureDbConnected();
    if (!ok) {
      return res.status(503).json({ ok: false, error: dbError });
    }
    if (!req.body || !req.body.products || !req.body.customers) {
      return res.status(400).json({ ok: false, error: 'ข้อมูลที่ส่งมาไม่ครบถ้วน' });
    }
    await saveStoreToDB(req.body);
    res.json({ ok: true, savedAt: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 4. ตรวจสอบการเข้าสู่ระบบด้วย ID ผู้ใช้งาน + รหัสผ่านจากฐานข้อมูลจริง (เตรียมไว้สำหรับ v0013)
app.post('/api/auth/login', async (req, res) => {
  try {
    const ok = await ensureDbConnected();
    if (!ok) {
      return res.status(503).json({ ok: false, error: 'ไม่สามารถเชื่อมต่อฐานข้อมูล MySQL ได้' });
    }
    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const [rows] = await getPool().query(
      'SELECT id, username, full_name, role, phone, email, status, password FROM employees WHERE LOWER(username) = ? OR LOWER(id) = ? LIMIT 1',
      [username, username]
    );
    const emp = rows[0];
    if (!emp || emp.password !== password) {
      return res.status(401).json({ ok: false, error: 'ID ผู้ใช้งาน หรือ รหัสผ่านไม่ถูกต้อง' });
    }
    if (emp.status !== 'ใช้งานอยู่') {
      return res.status(403).json({ ok: false, error: 'บัญชีนี้ถูกปิดใช้งาน กรุณาติดต่อ Admin' });
    }
    res.json({
      ok: true,
      user: {
        id: emp.id,
        username: emp.username,
        fullName: emp.full_name,
        role: emp.role,
        phone: emp.phone,
        email: emp.email
      }
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.listen(PORT, async () => {
  console.log('============================================================');
  console.log(`  WriteSpace Note & Co. Backend พร้อมทำงานแล้ว!`);
  console.log(`  เปิดหน้าเว็บได้ที่: http://localhost:${PORT}`);
  console.log('============================================================');
  const ok = await ensureDbConnected();
  if (ok) {
    console.log(`  [OK] เชื่อมต่อฐานข้อมูล MySQL (${DB_NAME} / ${ENV.DB_RUNTIME || 'XAMPP'}) เรียบร้อยแล้ว`);
  } else {
    console.log(`  [รอฐานข้อมูล] ยังไม่สามารถต่อ MySQL ได้: ${dbError}`);
  }
});
