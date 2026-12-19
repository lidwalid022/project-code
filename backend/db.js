const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

// อ่านไฟล์ .env และให้ค่าจาก Docker (process.env) มีสิทธิ์ทับได้
function loadEnv() {
  const envPath = path.join(__dirname, '.env');
  const env = {
    DB_HOST: '127.0.0.1',
    DB_PORT: '3306',
    DB_USER: 'root',
    DB_PASSWORD: '',
    DB_NAME: 'writespace_db',
    DB_RUNTIME: 'XAMPP',
    PORT: '3000'
  };
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx > 0) {
        const k = trimmed.slice(0, idx).trim();
        const v = trimmed.slice(idx + 1).trim();
        env[k] = v;
      }
    }
  }
  for (const k of ['DB_HOST', 'DB_PORT', 'DB_USER', 'DB_PASSWORD', 'DB_NAME', 'DB_RUNTIME', 'PORT']) {
    if (process.env[k] !== undefined) {
      env[k] = process.env[k];
    }
  }
  return env;
}

const ENV = loadEnv();
const DB_NAME = ENV.DB_NAME || 'writespace_db';
let pool = null;

async function initDatabase() {
  const schemaPath = path.join(__dirname, '..', 'database', 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');

  // เชื่อมต่อไปที่ MySQL ก่อนเพื่อสร้างฐานข้อมูล writespace_db และ 15 ตารางอัตโนมัติ
  const bootConn = await mysql.createConnection({
    host: ENV.DB_HOST,
    port: Number(ENV.DB_PORT || 3306),
    user: ENV.DB_USER,
    password: ENV.DB_PASSWORD,
    multipleStatements: true,
    allowPublicKeyRetrieval: true
  });
  await bootConn.query(schemaSql);
  await bootConn.end();

  pool = mysql.createPool({
    host: ENV.DB_HOST,
    port: Number(ENV.DB_PORT || 3306),
    user: ENV.DB_USER,
    password: ENV.DB_PASSWORD,
    database: DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    charset: 'utf8mb4',
    allowPublicKeyRetrieval: true
  });

  return pool;
}

function getPool() {
  return pool;
}

function parseJsonSafe(str, fallback) {
  try {
    return str ? JSON.parse(str) : fallback;
  } catch (err) {
    return fallback;
  }
}

async function isDatabaseSeeded() {
  if (!pool) return false;
  const [rows] = await pool.query('SELECT COUNT(*) AS cnt FROM employees');
  return Number(rows[0]?.cnt || 0) > 0;
}

async function loadStoreFromDB() {
  if (!pool) throw new Error('ยังไม่ได้เชื่อมต่อฐานข้อมูล MySQL');

  const [
    [settingsRows],
    [empRows],
    [prodRows],
    [custRows],
    [qtRows],
    [ordRows],
    [billRows],
    [mvRows],
    [invRows],
    [rcRows],
    [cnRows],
    [expRows],
    [dnRows],
    [sigRows],
    [logRows]
  ] = await Promise.all([
    pool.query('SELECT * FROM store_settings WHERE id = 1'),
    pool.query('SELECT * FROM employees ORDER BY sort_order ASC, id ASC'),
    pool.query('SELECT * FROM products ORDER BY sort_order ASC, id ASC'),
    pool.query('SELECT * FROM customers ORDER BY sort_order ASC, id ASC'),
    pool.query('SELECT * FROM quotations ORDER BY sort_order ASC, id DESC'),
    pool.query('SELECT * FROM orders ORDER BY sort_order ASC, id DESC'),
    pool.query('SELECT * FROM bills ORDER BY sort_order ASC, id DESC'),
    pool.query('SELECT * FROM stock_movements ORDER BY sort_order ASC, id DESC'),
    pool.query('SELECT * FROM invoices ORDER BY sort_order ASC, id DESC'),
    pool.query('SELECT * FROM tax_receipts ORDER BY sort_order ASC, id DESC'),
    pool.query('SELECT * FROM credit_notes ORDER BY sort_order ASC, id DESC'),
    pool.query('SELECT * FROM expenses ORDER BY sort_order ASC, id DESC'),
    pool.query('SELECT * FROM delivery_notes ORDER BY sort_order ASC, id DESC'),
    pool.query('SELECT * FROM doc_signatures'),
    pool.query('SELECT * FROM activity_logs ORDER BY sort_order ASC, id DESC')
  ]);

  const stRow = settingsRows[0];
  const settings = stRow ? {
    lowStockThreshold: Number(stRow.low_stock_threshold || 30),
    defaultOrgCreditDays: Number(stRow.default_org_credit_days || 15),
    company: {
      name: stRow.company_name || '',
      enName: stRow.company_en_name || '',
      taxId: stRow.tax_id || '',
      address: stRow.address || '',
      phone: stRow.phone || '',
      email: stRow.email || ''
    }
  } : null;

  const employees = empRows.map(r => ({
    id: r.id,
    username: r.username,
    fullName: r.full_name,
    role: r.role,
    phone: r.phone || '',
    email: r.email || '',
    password: r.password || '1234',
    status: r.status || 'ใช้งานอยู่',
    isPrimaryRole: Boolean(r.is_primary_role)
  }));

  const profiles = {};
  for (const e of employees) {
    if (e.isPrimaryRole || !profiles[e.role]) {
      profiles[e.role] = {
        empId: e.id,
        fullName: e.fullName,
        phone: e.phone,
        email: e.email,
        password: e.password
      };
    }
  }

  const signatures = {};
  for (const r of sigRows) {
    signatures[r.doc_id] = {
      left: {
        name: r.left_name || '',
        sigText: r.left_sig_text || '',
        strokes: parseJsonSafe(r.left_strokes_json, []),
        date: r.left_date || ''
      },
      right: {
        name: r.right_name || '',
        sigText: r.right_sig_text || '',
        strokes: parseJsonSafe(r.right_strokes_json, []),
        date: r.right_date || ''
      }
    };
  }

  return {
    settings,
    profiles,
    employees,
    signatures,
    products: prodRows.map(r => ({
      id: r.id,
      name: r.name,
      category: r.category,
      cost: Number(r.cost),
      price: Number(r.price),
      stock: Number(r.stock)
    })),
    customers: custRows.map(r => ({
      id: r.id,
      type: r.type,
      name: r.name,
      company: r.company || '',
      phone: r.phone || '',
      address: r.address || '',
      taxId: r.tax_id || '',
      note: r.note || ''
    })),
    quotations: qtRows.map(r => ({
      id: r.id,
      date: r.doc_date,
      customerId: r.customer_id,
      items: parseJsonSafe(r.items_json, []),
      discountType: r.discount_type || 'baht',
      discountValue: Number(r.discount_value || 0),
      discountAmount: Number(r.discount_amount || 0),
      includeVat: Boolean(r.include_vat),
      subtotal: Number(r.subtotal || 0),
      afterDiscount: Number(r.after_discount || 0),
      vat: Number(r.vat || 0),
      total: Number(r.total || 0),
      totalCost: Number(r.total_cost || 0),
      profit: Number(r.profit || 0),
      status: r.status || 'รอลูกค้ายืนยัน',
      note: r.note || ''
    })),
    orders: ordRows.map(r => ({
      id: r.id,
      date: r.doc_date,
      customerId: r.customer_id,
      sourceQuoteId: r.source_quote_id || '',
      items: parseJsonSafe(r.items_json, []),
      discountType: r.discount_type || 'baht',
      discountValue: Number(r.discount_value || 0),
      includeVat: Boolean(r.include_vat),
      orderedSubtotal: Number(r.ordered_subtotal || 0),
      orderedTotal: Number(r.ordered_total || 0),
      orderedCost: Number(r.ordered_cost || 0),
      orderedProfit: Number(r.ordered_profit || 0),
      saleStatus: r.sale_status || 'รอยืนยัน',
      deliveryStatus: r.delivery_status || 'รอจัดส่ง',
      paymentStatus: r.payment_status || 'รอชำระเงิน',
      cancelReason: r.cancel_reason || '',
      note: r.note || ''
    })),
    bills: billRows.map(r => ({
      id: r.id,
      orderId: r.order_id,
      round: Number(r.round_no || 1),
      date: r.doc_date,
      dueDate: r.due_date || '',
      customerId: r.customer_id,
      items: parseJsonSafe(r.items_json, []),
      subtotal: Number(r.subtotal || 0),
      discountAmount: Number(r.discount_amount || 0),
      afterDiscount: Number(r.after_discount || 0),
      includeVat: Boolean(r.include_vat),
      vat: Number(r.vat || 0),
      total: Number(r.total || 0),
      totalCost: Number(r.total_cost || 0),
      profit: Number(r.profit || 0),
      deliveryStatus: r.delivery_status || 'รอจัดส่ง',
      status: r.status || 'ออกบิลแล้ว',
      paymentStatus: r.payment_status || 'รอชำระเงิน',
      paidAmount: Number(r.paid_amount || 0),
      paidDate: r.paid_date || '',
      paymentMethod: r.payment_method || '',
      paymentRef: r.payment_ref || '',
      invoiceId: r.invoice_id || '',
      taxReceiptId: r.tax_receipt_id || '',
      note: r.note || ''
    })),
    stockMovements: mvRows.map(r => ({
      id: r.id,
      date: r.move_date,
      type: r.move_type,
      productId: r.product_id,
      qtyChange: Number(r.qty_change),
      balanceAfter: Number(r.balance_after),
      refOrderId: r.ref_order_id || '-',
      actor: r.actor || '',
      note: r.note || ''
    })),
    invoices: invRows.map(r => ({
      id: r.id,
      docType: r.doc_type,
      date: r.doc_date,
      dueDate: r.due_date,
      customerId: r.customer_id,
      billIds: parseJsonSafe(r.bill_ids_json, []),
      subtotal: Number(r.subtotal || 0),
      discountAmount: Number(r.discount_amount || 0),
      afterDiscount: Number(r.after_discount || 0),
      vat: Number(r.vat || 0),
      total: Number(r.total || 0),
      status: r.status || 'รอชำระเงิน',
      note: r.note || ''
    })),
    taxReceipts: rcRows.map(r => ({
      id: r.id,
      docType: r.doc_type,
      date: r.doc_date,
      billId: r.bill_id,
      orderId: r.order_id || '',
      customerId: r.customer_id,
      items: parseJsonSafe(r.items_json, []),
      subtotal: Number(r.subtotal || 0),
      discountAmount: Number(r.discount_amount || 0),
      afterDiscount: Number(r.after_discount || 0),
      includeVat: Boolean(r.include_vat),
      vat: Number(r.vat || 0),
      total: Number(r.total || 0),
      paymentMethod: r.payment_method || '',
      paymentRef: r.payment_ref || '',
      status: r.status || 'ออกเอกสารแล้ว',
      note: r.note || ''
    })),
    creditNotes: cnRows.map(r => ({
      id: r.id,
      date: r.doc_date,
      refDocId: r.ref_doc_id,
      billId: r.bill_id || '',
      customerId: r.customer_id,
      reason: r.reason || '',
      amountBeforeVat: Number(r.amount_before_vat || 0),
      includeVat: Boolean(r.include_vat),
      vat: Number(r.vat || 0),
      total: Number(r.total || 0),
      status: r.status || 'ออกเอกสารแล้ว',
      note: r.note || ''
    })),
    expenses: expRows.map(r => ({
      id: r.id,
      date: r.exp_date,
      category: r.category,
      vendor: r.vendor || '',
      description: r.description || '',
      amount: Number(r.amount || 0),
      paymentMethod: r.payment_method || 'โอนเงิน',
      status: r.status || 'จ่ายแล้ว',
      refNo: r.ref_no || '-',
      note: r.note || ''
    })),
    deliveryNotes: dnRows.map(r => ({
      id: r.id,
      date: r.doc_date,
      billId: r.bill_id,
      orderId: r.order_id || '',
      round: Number(r.round_no || 1),
      customerId: r.customer_id,
      items: parseJsonSafe(r.items_json, []),
      preparedBy: r.prepared_by || '',
      driverOrCarrier: r.driver_or_carrier || '',
      vehicleOrTracking: r.vehicle_or_tracking || '',
      receiverName: r.receiver_name || '',
      deliveredDate: r.delivered_date || '',
      status: r.status || 'รอจัดส่ง',
      issueReason: r.issue_reason || '',
      note: r.note || ''
    })),
    activityLogs: logRows.map(r => ({
      id: r.id,
      date: r.log_date,
      time: r.log_time || '',
      actor: r.actor || '',
      role: r.role_label || '',
      category: r.category || '',
      action: r.action || '',
      detail: r.detail || ''
    }))
  };
}

async function saveStoreToDB(store) {
  if (!pool) throw new Error('ยังไม่ได้เชื่อมต่อฐานข้อมูล MySQL');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1. ตั้งค่าร้าน
    const comp = (store.settings && store.settings.company) || {};
    await conn.query(
      `INSERT INTO store_settings (id, company_name, company_en_name, tax_id, address, phone, email, low_stock_threshold, default_org_credit_days)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         company_name = VALUES(company_name),
         company_en_name = VALUES(company_en_name),
         tax_id = VALUES(tax_id),
         address = VALUES(address),
         phone = VALUES(phone),
         email = VALUES(email),
         low_stock_threshold = VALUES(low_stock_threshold),
         default_org_credit_days = VALUES(default_org_credit_days)`,
      [
        comp.name || 'บริษัท ไรท์สเปซ โน้ต แอนด์ โค จำกัด',
        comp.enName || 'WriteSpace Note & Co., Ltd.',
        comp.taxId || '',
        comp.address || '',
        comp.phone || '',
        comp.email || '',
        Number(store.settings?.lowStockThreshold || 30),
        Number(store.settings?.defaultOrgCreditDays || 15)
      ]
    );

    // 2. อัปเดตตารางข้อมูลหลักทั้งหมดแบบปลอดภัยใน Transaction เดียว
    const tablesToRefresh = [
      'employees', 'products', 'customers', 'quotations', 'orders',
      'bills', 'stock_movements', 'invoices', 'tax_receipts',
      'credit_notes', 'expenses', 'delivery_notes', 'doc_signatures', 'activity_logs'
    ];
    for (const tbl of tablesToRefresh) {
      await conn.query(`DELETE FROM \`${tbl}\``);
    }

    for (let i = 0; i < (store.employees || []).length; i++) {
      const e = store.employees[i];
      await conn.query(
        'INSERT INTO employees (id, username, full_name, role, phone, email, password, status, is_primary_role, sort_order) VALUES (?,?,?,?,?,?,?,?,?,?)',
        [e.id, e.username || e.id.toLowerCase(), e.fullName, e.role, e.phone || '', e.email || '', e.password || '1234', e.status || 'ใช้งานอยู่', e.isPrimaryRole ? 1 : 0, i]
      );
    }

    for (let i = 0; i < (store.products || []).length; i++) {
      const p = store.products[i];
      await conn.query(
        'INSERT INTO products (id, name, category, cost, price, stock, sort_order) VALUES (?,?,?,?,?,?,?)',
        [p.id, p.name, p.category, Number(p.cost || 0), Number(p.price || 0), Number(p.stock || 0), i]
      );
    }

    for (let i = 0; i < (store.customers || []).length; i++) {
      const c = store.customers[i];
      await conn.query(
        'INSERT INTO customers (id, type, name, company, phone, address, tax_id, note, sort_order) VALUES (?,?,?,?,?,?,?,?,?)',
        [c.id, c.type || 'retail', c.name, c.company || '', c.phone || '', c.address || '', c.taxId || '', c.note || '', i]
      );
    }

    for (let i = 0; i < (store.quotations || []).length; i++) {
      const q = store.quotations[i];
      await conn.query(
        'INSERT INTO quotations (id, doc_date, customer_id, items_json, discount_type, discount_value, discount_amount, include_vat, subtotal, after_discount, vat, total, total_cost, profit, status, note, sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        [q.id, q.date, q.customerId, JSON.stringify(q.items || []), q.discountType || 'baht', Number(q.discountValue || 0), Number(q.discountAmount || 0), q.includeVat ? 1 : 0, Number(q.subtotal || 0), Number(q.afterDiscount || 0), Number(q.vat || 0), Number(q.total || 0), Number(q.totalCost || 0), Number(q.profit || 0), q.status || 'รอลูกค้ายืนยัน', q.note || '', i]
      );
    }

    for (let i = 0; i < (store.orders || []).length; i++) {
      const o = store.orders[i];
      await conn.query(
        'INSERT INTO orders (id, doc_date, customer_id, source_quote_id, items_json, discount_type, discount_value, include_vat, ordered_subtotal, ordered_total, ordered_cost, ordered_profit, sale_status, delivery_status, payment_status, cancel_reason, note, sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        [o.id, o.date, o.customerId, o.sourceQuoteId || '', JSON.stringify(o.items || []), o.discountType || 'baht', Number(o.discountValue || 0), o.includeVat ? 1 : 0, Number(o.orderedSubtotal || 0), Number(o.orderedTotal || 0), Number(o.orderedCost || 0), Number(o.orderedProfit || 0), o.saleStatus || 'รอยืนยัน', o.deliveryStatus || 'รอจัดส่ง', o.paymentStatus || 'รอชำระเงิน', o.cancelReason || '', o.note || '', i]
      );
    }

    for (let i = 0; i < (store.bills || []).length; i++) {
      const b = store.bills[i];
      await conn.query(
        'INSERT INTO bills (id, order_id, round_no, doc_date, due_date, customer_id, items_json, subtotal, discount_amount, after_discount, include_vat, vat, total, total_cost, profit, delivery_status, status, payment_status, paid_amount, paid_date, payment_method, payment_ref, invoice_id, tax_receipt_id, note, sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        [b.id, b.orderId, Number(b.round || 1), b.date, b.dueDate || '', b.customerId, JSON.stringify(b.items || []), Number(b.subtotal || 0), Number(b.discountAmount || 0), Number(b.afterDiscount || 0), b.includeVat ? 1 : 0, Number(b.vat || 0), Number(b.total || 0), Number(b.totalCost || 0), Number(b.profit || 0), b.deliveryStatus || 'รอจัดส่ง', b.status || 'ออกบิลแล้ว', b.paymentStatus || 'รอชำระเงิน', Number(b.paidAmount || 0), b.paidDate || '', b.paymentMethod || '', b.paymentRef || '', b.invoiceId || '', b.taxReceiptId || '', b.note || '', i]
      );
    }

    for (let i = 0; i < (store.stockMovements || []).length; i++) {
      const m = store.stockMovements[i];
      await conn.query(
        'INSERT INTO stock_movements (id, move_date, move_type, product_id, qty_change, balance_after, ref_order_id, actor, note, sort_order) VALUES (?,?,?,?,?,?,?,?,?,?)',
        [m.id, m.date, m.type, m.productId, Number(m.qtyChange || 0), Number(m.balanceAfter || 0), m.refOrderId || '-', m.actor || '', m.note || '', i]
      );
    }

    for (let i = 0; i < (store.invoices || []).length; i++) {
      const inv = store.invoices[i];
      await conn.query(
        'INSERT INTO invoices (id, doc_type, doc_date, due_date, customer_id, bill_ids_json, subtotal, discount_amount, after_discount, vat, total, status, note, sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        [inv.id, inv.docType, inv.date, inv.dueDate, inv.customerId, JSON.stringify(inv.billIds || []), Number(inv.subtotal || 0), Number(inv.discountAmount || 0), Number(inv.afterDiscount || 0), Number(inv.vat || 0), Number(inv.total || 0), inv.status || 'รอชำระเงิน', inv.note || '', i]
      );
    }

    for (let i = 0; i < (store.taxReceipts || []).length; i++) {
      const r = store.taxReceipts[i];
      await conn.query(
        'INSERT INTO tax_receipts (id, doc_type, doc_date, bill_id, order_id, customer_id, items_json, subtotal, discount_amount, after_discount, include_vat, vat, total, payment_method, payment_ref, status, note, sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        [r.id, r.docType, r.date, r.billId, r.orderId || '', r.customerId, JSON.stringify(r.items || []), Number(r.subtotal || 0), Number(r.discountAmount || 0), Number(r.afterDiscount || 0), r.includeVat ? 1 : 0, Number(r.vat || 0), Number(r.total || 0), r.paymentMethod || '', r.paymentRef || '', r.status || 'ออกเอกสารแล้ว', r.note || '', i]
      );
    }

    for (let i = 0; i < (store.creditNotes || []).length; i++) {
      const cn = store.creditNotes[i];
      await conn.query(
        'INSERT INTO credit_notes (id, doc_date, ref_doc_id, bill_id, customer_id, reason, amount_before_vat, include_vat, vat, total, status, note, sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
        [cn.id, cn.date, cn.refDocId, cn.billId || '', cn.customerId, cn.reason || '', Number(cn.amountBeforeVat || 0), cn.includeVat ? 1 : 0, Number(cn.vat || 0), Number(cn.total || 0), cn.status || 'ออกเอกสารแล้ว', cn.note || '', i]
      );
    }

    for (let i = 0; i < (store.expenses || []).length; i++) {
      const e = store.expenses[i];
      await conn.query(
        'INSERT INTO expenses (id, exp_date, category, vendor, description, amount, payment_method, status, ref_no, note, sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
        [e.id, e.date, e.category, e.vendor || '', e.description || '', Number(e.amount || 0), e.paymentMethod || 'โอนเงิน', e.status || 'จ่ายแล้ว', e.refNo || '-', e.note || '', i]
      );
    }

    for (let i = 0; i < (store.deliveryNotes || []).length; i++) {
      const dn = store.deliveryNotes[i];
      await conn.query(
        'INSERT INTO delivery_notes (id, doc_date, bill_id, order_id, round_no, customer_id, items_json, prepared_by, driver_or_carrier, vehicle_or_tracking, receiver_name, delivered_date, status, issue_reason, note, sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        [dn.id, dn.date, dn.billId, dn.orderId || '', Number(dn.round || 1), dn.customerId, JSON.stringify(dn.items || []), dn.preparedBy || '', dn.driverOrCarrier || '', dn.vehicleOrTracking || '', dn.receiverName || '', dn.deliveredDate || '', dn.status || 'รอจัดส่ง', dn.issueReason || '', dn.note || '', i]
      );
    }

    for (const [docId, sig] of Object.entries(store.signatures || {})) {
      await conn.query(
        'INSERT INTO doc_signatures (doc_id, left_name, left_sig_text, left_strokes_json, left_date, right_name, right_sig_text, right_strokes_json, right_date) VALUES (?,?,?,?,?,?,?,?,?)',
        [
          docId,
          sig.left?.name || '',
          sig.left?.sigText || '',
          JSON.stringify(sig.left?.strokes || []),
          sig.left?.date || '',
          sig.right?.name || '',
          sig.right?.sigText || '',
          JSON.stringify(sig.right?.strokes || []),
          sig.right?.date || ''
        ]
      );
    }

    for (let i = 0; i < (store.activityLogs || []).length; i++) {
      const l = store.activityLogs[i];
      await conn.query(
        'INSERT INTO activity_logs (id, log_date, log_time, actor, role_label, category, action, detail, sort_order) VALUES (?,?,?,?,?,?,?,?,?)',
        [l.id, l.date, l.time || '', l.actor || '', l.role || '', l.category || '', l.action || '', l.detail || '', i]
      );
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = {
  ENV,
  DB_NAME,
  initDatabase,
  getPool,
  isDatabaseSeeded,
  loadStoreFromDB,
  saveStoreToDB
};
