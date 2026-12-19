-- =============================================================================
-- WriteSpace Note & Co. — โครงสร้างฐานข้อมูล MySQL (XAMPP / Docker)
-- ชื่อฐานข้อมูล: writespace_db (รองรับภาษาไทยครบถ้วน utf8mb4)
-- =============================================================================

CREATE DATABASE IF NOT EXISTS `writespace_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `writespace_db`;

-- 1. ตั้งค่าร้านและข้อมูลบริษัท
CREATE TABLE IF NOT EXISTS `store_settings` (
  `id` INT PRIMARY KEY DEFAULT 1,
  `company_name` VARCHAR(255) NOT NULL,
  `company_en_name` VARCHAR(255) DEFAULT '',
  `tax_id` VARCHAR(50) DEFAULT '',
  `address` TEXT,
  `phone` VARCHAR(100) DEFAULT '',
  `email` VARCHAR(150) DEFAULT '',
  `low_stock_threshold` INT NOT NULL DEFAULT 30,
  `default_org_credit_days` INT NOT NULL DEFAULT 15,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. พนักงานและตำแหน่ง (4 ตำแหน่ง: admin, accounting, sale, store)
CREATE TABLE IF NOT EXISTS `employees` (
  `id` VARCHAR(32) PRIMARY KEY,
  `username` VARCHAR(64) NOT NULL UNIQUE,
  `full_name` VARCHAR(200) NOT NULL,
  `role` VARCHAR(32) NOT NULL,
  `phone` VARCHAR(64) DEFAULT '',
  `email` VARCHAR(150) DEFAULT '',
  `password` VARCHAR(255) NOT NULL DEFAULT '1234',
  `status` VARCHAR(32) NOT NULL DEFAULT 'ใช้งานอยู่',
  `is_primary_role` TINYINT(1) NOT NULL DEFAULT 0,
  `sort_order` INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. สินค้าและสต็อกคงเหลือ
CREATE TABLE IF NOT EXISTS `products` (
  `id` VARCHAR(32) PRIMARY KEY,
  `name` VARCHAR(255) NOT NULL,
  `category` VARCHAR(120) NOT NULL,
  `cost` DECIMAL(12,2) NOT NULL DEFAULT 0,
  `price` DECIMAL(12,2) NOT NULL DEFAULT 0,
  `stock` INT NOT NULL DEFAULT 0,
  `sort_order` INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. รายชื่อลูกค้า (องค์กร และ รายย่อย)
CREATE TABLE IF NOT EXISTS `customers` (
  `id` VARCHAR(32) PRIMARY KEY,
  `type` VARCHAR(20) NOT NULL DEFAULT 'retail',
  `name` VARCHAR(200) NOT NULL,
  `company` VARCHAR(255) DEFAULT '',
  `phone` VARCHAR(64) DEFAULT '',
  `address` TEXT,
  `tax_id` VARCHAR(50) DEFAULT '',
  `note` TEXT,
  `sort_order` INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. ใบเสนอราคา
CREATE TABLE IF NOT EXISTS `quotations` (
  `id` VARCHAR(40) PRIMARY KEY,
  `doc_date` VARCHAR(20) NOT NULL,
  `customer_id` VARCHAR(32) NOT NULL,
  `items_json` LONGTEXT NOT NULL,
  `discount_type` VARCHAR(20) DEFAULT 'baht',
  `discount_value` DECIMAL(12,2) DEFAULT 0,
  `discount_amount` DECIMAL(12,2) DEFAULT 0,
  `include_vat` TINYINT(1) DEFAULT 0,
  `subtotal` DECIMAL(12,2) DEFAULT 0,
  `after_discount` DECIMAL(12,2) DEFAULT 0,
  `vat` DECIMAL(12,2) DEFAULT 0,
  `total` DECIMAL(12,2) DEFAULT 0,
  `total_cost` DECIMAL(12,2) DEFAULT 0,
  `profit` DECIMAL(12,2) DEFAULT 0,
  `status` VARCHAR(64) DEFAULT 'รอลูกค้ายืนยัน',
  `note` TEXT,
  `sort_order` INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. คำสั่งซื้อ (รองรับแบ่งส่ง / ค้างส่ง)
CREATE TABLE IF NOT EXISTS `orders` (
  `id` VARCHAR(40) PRIMARY KEY,
  `doc_date` VARCHAR(20) NOT NULL,
  `customer_id` VARCHAR(32) NOT NULL,
  `source_quote_id` VARCHAR(40) DEFAULT '',
  `items_json` LONGTEXT NOT NULL,
  `discount_type` VARCHAR(20) DEFAULT 'baht',
  `discount_value` DECIMAL(12,2) DEFAULT 0,
  `include_vat` TINYINT(1) DEFAULT 0,
  `ordered_subtotal` DECIMAL(12,2) DEFAULT 0,
  `ordered_total` DECIMAL(12,2) DEFAULT 0,
  `ordered_cost` DECIMAL(12,2) DEFAULT 0,
  `ordered_profit` DECIMAL(12,2) DEFAULT 0,
  `sale_status` VARCHAR(64) DEFAULT 'รอยืนยัน',
  `delivery_status` VARCHAR(64) DEFAULT 'รอจัดส่ง',
  `payment_status` VARCHAR(64) DEFAULT 'รอชำระเงิน',
  `cancel_reason` TEXT,
  `note` TEXT,
  `sort_order` INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. บิลขาย / บิลแบ่งส่งแต่ละรอบ
CREATE TABLE IF NOT EXISTS `bills` (
  `id` VARCHAR(40) PRIMARY KEY,
  `order_id` VARCHAR(40) NOT NULL,
  `round_no` INT NOT NULL DEFAULT 1,
  `doc_date` VARCHAR(20) NOT NULL,
  `due_date` VARCHAR(20) DEFAULT '',
  `customer_id` VARCHAR(32) NOT NULL,
  `items_json` LONGTEXT NOT NULL,
  `subtotal` DECIMAL(12,2) DEFAULT 0,
  `discount_amount` DECIMAL(12,2) DEFAULT 0,
  `after_discount` DECIMAL(12,2) DEFAULT 0,
  `include_vat` TINYINT(1) DEFAULT 0,
  `vat` DECIMAL(12,2) DEFAULT 0,
  `total` DECIMAL(12,2) DEFAULT 0,
  `total_cost` DECIMAL(12,2) DEFAULT 0,
  `profit` DECIMAL(12,2) DEFAULT 0,
  `delivery_status` VARCHAR(64) DEFAULT 'รอจัดส่ง',
  `status` VARCHAR(64) DEFAULT 'ออกบิลแล้ว',
  `payment_status` VARCHAR(64) DEFAULT 'รอชำระเงิน',
  `paid_amount` DECIMAL(12,2) DEFAULT 0,
  `paid_date` VARCHAR(20) DEFAULT '',
  `payment_method` VARCHAR(64) DEFAULT '',
  `payment_ref` VARCHAR(255) DEFAULT '',
  `invoice_id` VARCHAR(40) DEFAULT '',
  `tax_receipt_id` VARCHAR(40) DEFAULT '',
  `note` TEXT,
  `sort_order` INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. ประวัติการเคลื่อนไหวคลังสินค้า (รับเข้า / จัดส่งออก / คืนสต็อก)
CREATE TABLE IF NOT EXISTS `stock_movements` (
  `id` VARCHAR(40) PRIMARY KEY,
  `move_date` VARCHAR(20) NOT NULL,
  `move_type` VARCHAR(20) NOT NULL,
  `product_id` VARCHAR(32) NOT NULL,
  `qty_change` INT NOT NULL,
  `balance_after` INT NOT NULL,
  `ref_order_id` VARCHAR(64) DEFAULT '-',
  `actor` VARCHAR(150) DEFAULT '',
  `note` TEXT,
  `sort_order` INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. ใบแจ้งหนี้ / ใบวางบิล (Accounting)
CREATE TABLE IF NOT EXISTS `invoices` (
  `id` VARCHAR(40) PRIMARY KEY,
  `doc_type` VARCHAR(64) NOT NULL,
  `doc_date` VARCHAR(20) NOT NULL,
  `due_date` VARCHAR(20) NOT NULL,
  `customer_id` VARCHAR(32) NOT NULL,
  `bill_ids_json` TEXT NOT NULL,
  `subtotal` DECIMAL(12,2) DEFAULT 0,
  `discount_amount` DECIMAL(12,2) DEFAULT 0,
  `after_discount` DECIMAL(12,2) DEFAULT 0,
  `vat` DECIMAL(12,2) DEFAULT 0,
  `total` DECIMAL(12,2) DEFAULT 0,
  `status` VARCHAR(64) DEFAULT 'รอชำระเงิน',
  `note` TEXT,
  `sort_order` INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. ใบกำกับภาษี / ใบเสร็จรับเงิน (Accounting)
CREATE TABLE IF NOT EXISTS `tax_receipts` (
  `id` VARCHAR(40) PRIMARY KEY,
  `doc_type` VARCHAR(100) NOT NULL,
  `doc_date` VARCHAR(20) NOT NULL,
  `bill_id` VARCHAR(40) NOT NULL,
  `order_id` VARCHAR(40) DEFAULT '',
  `customer_id` VARCHAR(32) NOT NULL,
  `items_json` LONGTEXT NOT NULL,
  `subtotal` DECIMAL(12,2) DEFAULT 0,
  `discount_amount` DECIMAL(12,2) DEFAULT 0,
  `after_discount` DECIMAL(12,2) DEFAULT 0,
  `include_vat` TINYINT(1) DEFAULT 0,
  `vat` DECIMAL(12,2) DEFAULT 0,
  `total` DECIMAL(12,2) DEFAULT 0,
  `payment_method` VARCHAR(64) DEFAULT '',
  `payment_ref` VARCHAR(255) DEFAULT '',
  `status` VARCHAR(64) DEFAULT 'ออกเอกสารแล้ว',
  `note` TEXT,
  `sort_order` INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. ใบลดหนี้ (Credit Notes)
CREATE TABLE IF NOT EXISTS `credit_notes` (
  `id` VARCHAR(40) PRIMARY KEY,
  `doc_date` VARCHAR(20) NOT NULL,
  `ref_doc_id` VARCHAR(40) NOT NULL,
  `bill_id` VARCHAR(40) DEFAULT '',
  `customer_id` VARCHAR(32) NOT NULL,
  `reason` TEXT,
  `amount_before_vat` DECIMAL(12,2) DEFAULT 0,
  `include_vat` TINYINT(1) DEFAULT 0,
  `vat` DECIMAL(12,2) DEFAULT 0,
  `total` DECIMAL(12,2) DEFAULT 0,
  `status` VARCHAR(64) DEFAULT 'ออกเอกสารแล้ว',
  `note` TEXT,
  `sort_order` INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. รายจ่ายของร้าน (Expenses)
CREATE TABLE IF NOT EXISTS `expenses` (
  `id` VARCHAR(40) PRIMARY KEY,
  `exp_date` VARCHAR(20) NOT NULL,
  `category` VARCHAR(120) NOT NULL,
  `vendor` VARCHAR(200) DEFAULT '',
  `description` TEXT,
  `amount` DECIMAL(12,2) NOT NULL DEFAULT 0,
  `payment_method` VARCHAR(64) DEFAULT 'โอนเงิน',
  `status` VARCHAR(32) DEFAULT 'จ่ายแล้ว',
  `ref_no` VARCHAR(100) DEFAULT '-',
  `note` TEXT,
  `sort_order` INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. เอกสารใบส่งของ (Delivery Notes — Store)
CREATE TABLE IF NOT EXISTS `delivery_notes` (
  `id` VARCHAR(40) PRIMARY KEY,
  `doc_date` VARCHAR(20) NOT NULL,
  `bill_id` VARCHAR(40) NOT NULL,
  `order_id` VARCHAR(40) DEFAULT '',
  `round_no` INT DEFAULT 1,
  `customer_id` VARCHAR(32) NOT NULL,
  `items_json` LONGTEXT NOT NULL,
  `prepared_by` VARCHAR(150) DEFAULT '',
  `driver_or_carrier` VARCHAR(150) DEFAULT '',
  `vehicle_or_tracking` VARCHAR(150) DEFAULT '',
  `receiver_name` VARCHAR(150) DEFAULT '',
  `delivered_date` VARCHAR(20) DEFAULT '',
  `status` VARCHAR(64) DEFAULT 'รอจัดส่ง',
  `issue_reason` TEXT,
  `note` TEXT,
  `sort_order` INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. ลายเซ็นบนเอกสารทั้ง 6 แบบ
CREATE TABLE IF NOT EXISTS `doc_signatures` (
  `doc_id` VARCHAR(40) PRIMARY KEY,
  `left_name` VARCHAR(200) DEFAULT '',
  `left_sig_text` VARCHAR(200) DEFAULT '',
  `left_strokes_json` LONGTEXT,
  `left_date` VARCHAR(20) DEFAULT '',
  `right_name` VARCHAR(200) DEFAULT '',
  `right_sig_text` VARCHAR(200) DEFAULT '',
  `right_strokes_json` LONGTEXT,
  `right_date` VARCHAR(20) DEFAULT ''
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. ประวัติการใช้งานระบบ (Activity Logs)
CREATE TABLE IF NOT EXISTS `activity_logs` (
  `id` VARCHAR(40) PRIMARY KEY,
  `log_date` VARCHAR(20) NOT NULL,
  `log_time` VARCHAR(16) DEFAULT '',
  `actor` VARCHAR(150) DEFAULT '',
  `role_label` VARCHAR(100) DEFAULT '',
  `category` VARCHAR(64) DEFAULT '',
  `action` VARCHAR(255) NOT NULL,
  `detail` TEXT,
  `sort_order` INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
