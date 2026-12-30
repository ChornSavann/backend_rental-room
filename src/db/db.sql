CREATE DATABASE IF NOT EXISTS retail_management CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE retail_management;
-- 0. អគារ (Buildings - ត្រូវបង្កើតមុន expenses)
CREATE TABLE IF NOT EXISTS buildings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  address TEXT NULL,
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
-- 1. អ្នកប្រើប្រាស់ប្រព័ន្ធ (Admin / ម្ចាស់ផ្ទះ / បុគ្គលិក)
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  name_kh VARCHAR(150) NULL,
  name_en VARCHAR(150) NULL,
  email VARCHAR(150) NULL UNIQUE,
  image VARCHAR(255) NULL,
  phone VARCHAR(30) NULL,
  role ENUM('admin', 'staff') DEFAULT 'admin',
  status ENUM('active', 'inactive') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS password_resets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(150) NOT NULL,
  otp_hash VARCHAR(255) NOT NULL,
  expires_at DATETIME NOT NULL,
  verified TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_password_resets_email (email)
);
-- 2. ប្រភេទបន្ទប់ (Room Types)
CREATE TABLE IF NOT EXISTS room_types (
  room_type_id INT AUTO_INCREMENT PRIMARY KEY,
  type_name VARCHAR(100) NOT NULL UNIQUE,
  base_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  description TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
-- 3. បញ្ជីបន្ទប់ជួល (Room List)
CREATE TABLE IF NOT EXISTS rooms (
  room_id INT AUTO_INCREMENT PRIMARY KEY,
  room_type_id INT NULL,
  building_id INT NULL,
  room_number VARCHAR(20) NOT NULL UNIQUE,
  floor VARCHAR(20) NULL,
  monthly_price DECIMAL(10, 2) NOT NULL,
  status ENUM('available', 'occupied', 'maintenance') DEFAULT 'available',
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rooms_type FOREIGN KEY (room_type_id) REFERENCES room_types(room_type_id) ON DELETE
  SET
    NULL,
    CONSTRAINT fk_rooms_building FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE
  SET
    NULL
);
-- 4. ព័ត៌មានអ្នកជួល (Tenants)
CREATE TABLE IF NOT EXISTS tenants (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name_kh VARCHAR(250) NOT NULL,
  name_en VARCHAR(250) NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  telegram VARCHAR(100) NULL,
  telegram_chat_id VARCHAR(100) NULL,
  gender ENUM('male', 'female', 'other') DEFAULT 'other',
  date_of_birth DATE NULL,
  nationality VARCHAR(50) DEFAULT 'Cambodian',
  occupation VARCHAR(100) NULL,
  phone VARCHAR(30) NOT NULL,
  id_card_number VARCHAR(50) UNIQUE NULL,
  id_card_image VARCHAR(255) NULL,
  address TEXT NULL,
  current_address VARCHAR(250) NULL,
  emergency_contact VARCHAR(100) NULL,
  status ENUM('active', 'moved_out') DEFAULT 'active',
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
-- 5. កិច្ចសន្យាជួលបន្ទប់ (Contracts)
CREATE TABLE IF NOT EXISTS contracts (
  contract_id INT AUTO_INCREMENT PRIMARY KEY,
  room_id INT NOT NULL,
  tenant_id INT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NULL,
  monthly_rent DECIMAL(10, 2) NOT NULL,
  deposit_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  status ENUM('active', 'ended', 'cancelled') DEFAULT 'active',
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_contracts_room FOREIGN KEY (room_id) REFERENCES rooms(room_id) ON DELETE RESTRICT,
  CONSTRAINT fk_contracts_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE RESTRICT
);
-- 6. តម្លៃទឹក-ភ្លើង និងសេវាកម្ម (Utility Prices)
CREATE TABLE IF NOT EXISTS utility_prices (
  price_id INT AUTO_INCREMENT PRIMARY KEY,
  exchange_rate INT NOT NULL DEFAULT 4000,
  electric_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  water_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  trash_fee DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  wifi_fee DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  effective_date DATE NOT NULL,
  is_active TINYINT(1) DEFAULT 1,
  notes VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
-- 7. ការកត់ត្រាទឹកភ្លើងប្រចាំខែ (Utility Readings)
CREATE TABLE IF NOT EXISTS utility_readings (
  reading_id INT AUTO_INCREMENT PRIMARY KEY,
  room_id INT NOT NULL,
  price_id INT NULL,
  billing_month DATE NOT NULL,
  electric_old INT NOT NULL DEFAULT 0,
  electric_new INT NOT NULL DEFAULT 0,
  electric_used INT AS (electric_new - electric_old) STORED,
  electric_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  water_old INT NOT NULL DEFAULT 0,
  water_new INT NOT NULL DEFAULT 0,
  water_used INT AS (water_new - water_old) STORED,
  water_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  recorded_by INT NULL,
  notes VARCHAR(255) NULL,
  recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ur_room FOREIGN KEY (room_id) REFERENCES rooms(room_id) ON DELETE CASCADE,
  CONSTRAINT fk_ur_price FOREIGN KEY (price_id) REFERENCES utility_prices(price_id) ON DELETE
  SET
    NULL,
    CONSTRAINT fk_ur_user FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE
  SET
    NULL,
    UNIQUE KEY unique_room_month (room_id, billing_month)
);
-- 8. វិក្កយបត្រប្រចាំខែ (Invoices)
CREATE TABLE IF NOT EXISTS invoices (
  invoice_id INT AUTO_INCREMENT PRIMARY KEY,
  invoice_no VARCHAR(50) NOT NULL UNIQUE,
  contract_id INT NOT NULL,
  reading_id INT NULL,
  billing_month DATE NOT NULL,
  room_fee DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  electric_fee DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  water_fee DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  trash_fee DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  wifi_fee DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  other_fee DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  discount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  paid_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  due_date DATE NULL,
  status ENUM('unpaid', 'partial', 'paid', 'overdue') DEFAULT 'unpaid',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_inv_contract FOREIGN KEY (contract_id) REFERENCES contracts(contract_id) ON DELETE CASCADE,
  CONSTRAINT fk_inv_reading FOREIGN KEY (reading_id) REFERENCES utility_readings(reading_id) ON DELETE
  SET
    NULL
);
-- 9. ប្រវត្តិការបង់ប្រាក់ (Payments)
CREATE TABLE IF NOT EXISTS payments (
  payment_id INT AUTO_INCREMENT PRIMARY KEY,
  receipt_no VARCHAR(50) UNIQUE NULL,
  invoice_id INT NOT NULL,
  user_id INT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  payment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  payment_method ENUM('cash', 'khqr', 'bank_transfer') DEFAULT 'cash',
  reference_no VARCHAR(100) NULL,
  status ENUM('completed', 'cancelled') DEFAULT 'completed',
  note VARCHAR(255) NULL,
  CONSTRAINT fk_pay_invoice FOREIGN KEY (invoice_id) REFERENCES invoices(invoice_id) ON DELETE CASCADE,
  CONSTRAINT fk_pay_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE
  SET
    NULL
);
-- 10. ប័ណ្ណទូទាត់ / វិក្កយបត្រព្រីនចេញ (Vouchers)
CREATE TABLE IF NOT EXISTS vouchers (
  voucher_id INT AUTO_INCREMENT PRIMARY KEY,
  voucher_no VARCHAR(50) NOT NULL UNIQUE,
  invoice_id INT NULL,
  payment_id INT NULL,
  room_id INT NOT NULL,
  tenant_id INT NOT NULL,
  issue_date DATE NOT NULL,
  amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  description VARCHAR(255) NULL,
  issued_by INT NULL,
  status ENUM('issued', 'void') DEFAULT 'issued',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_vou_invoice FOREIGN KEY (invoice_id) REFERENCES invoices(invoice_id) ON DELETE
  SET
    NULL,
    CONSTRAINT fk_vou_payment FOREIGN KEY (payment_id) REFERENCES payments(payment_id) ON DELETE
  SET
    NULL,
    CONSTRAINT fk_vou_room FOREIGN KEY (room_id) REFERENCES rooms(room_id) ON DELETE RESTRICT,
    CONSTRAINT fk_vou_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE RESTRICT,
    CONSTRAINT fk_vou_user FOREIGN KEY (issued_by) REFERENCES users(id) ON DELETE
  SET
    NULL
);
-- 11. ការជួសជុល និងថែទាំបន្ទប់ (Maintenance)
CREATE TABLE IF NOT EXISTS maintenance_requests (
  request_id INT AUTO_INCREMENT PRIMARY KEY,
  room_id INT NOT NULL,
  tenant_id INT NULL,
  issue_title VARCHAR(150) NOT NULL,
  description TEXT NULL,
  cost DECIMAL(10, 2) DEFAULT 0.00,
  status ENUM('pending', 'in_progress', 'completed') DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_mr_room FOREIGN KEY (room_id) REFERENCES rooms(room_id) ON DELETE CASCADE,
  CONSTRAINT fk_mr_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE
  SET
    NULL
);
-- 12. ចំណាយ (Expenses)
CREATE TABLE IF NOT EXISTS expenses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  building_id INT NULL,
  title VARCHAR(150) NOT NULL,
  category ENUM('maintenance', 'utilities', 'salary', 'other') DEFAULT 'maintenance',
  amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  expense_date DATE NOT NULL,
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_exp_building FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE
  SET
    NULL
);
-- 13. ប្រាក់កក់ (Deposits)
CREATE TABLE IF NOT EXISTS deposits (
  deposit_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  contract_id BIGINT UNSIGNED NOT NULL,
  deposit_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  currency ENUM('USD', 'KHR') NOT NULL DEFAULT 'USD',
  fx_rate_snapshot DECIMAL(10, 2) NOT NULL DEFAULT 4000.00,
  status ENUM('held', 'settled', 'refunded') NOT NULL DEFAULT 'held',
  utility_arrears DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  damage_fee DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  other_deductions DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  refund_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  balance_due DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  payment_method VARCHAR(32) NULL,
  receipt_no VARCHAR(40) NULL UNIQUE,
  notes TEXT NULL,
  received_at DATETIME NULL,
  settled_at DATETIME NULL,
  settled_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_deposits_contract (contract_id),
  INDEX idx_deposits_status (status)
);
-- 14. ការកាត់កងប្រាក់កក់លើវិក្កយបត្រ (Deposit Applications)
CREATE TABLE IF NOT EXISTS deposit_applications (
  application_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  deposit_id BIGINT UNSIGNED NOT NULL,
  contract_id BIGINT UNSIGNED NOT NULL,
  invoice_id BIGINT UNSIGNED NOT NULL,
  payment_id BIGINT UNSIGNED NULL,
  amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  currency ENUM('USD', 'KHR') NOT NULL DEFAULT 'USD',
  fx_rate_snapshot DECIMAL(10, 2) NOT NULL DEFAULT 4000.00,
  status ENUM('applied', 'cancelled', 'void') NOT NULL DEFAULT 'applied',
  notes VARCHAR(255) NULL,
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_da_deposit (deposit_id),
  INDEX idx_da_invoice (invoice_id),
  INDEX idx_da_contract (contract_id)
);
-- 15. ការកាត់កងប្រាក់កក់ផ្សេងៗ (Deposit Deductions)
CREATE TABLE IF NOT EXISTS deposit_deductions (
  deduction_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  deposit_id BIGINT UNSIGNED NOT NULL,
  category ENUM(
    'utility_arrears',
    'damage_fee',
    'cleaning',
    'unpaid_rent',
    'other'
  ) NOT NULL,
  description VARCHAR(255) NOT NULL,
  amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  evidence_url VARCHAR(500) NULL,
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_dd_deposit FOREIGN KEY (deposit_id) REFERENCES deposits(deposit_id) ON DELETE CASCADE
);
-- 16. ឯកសារអ្នកជួល (Tenant Documents)
CREATE TABLE IF NOT EXISTS tenant_documents (
  document_id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id INT NOT NULL,
  contract_id INT NULL,
  doc_type ENUM('id_card', 'passport', 'contract_pdf', 'other') NOT NULL DEFAULT 'id_card',
  doc_number VARCHAR(100) NULL,
  title VARCHAR(180) NULL,
  file_url VARCHAR(500) NOT NULL,
  file_name VARCHAR(255) NULL,
  expiry_date DATE NULL,
  notes TEXT NULL,
  uploaded_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_doc_tenant (tenant_id),
  INDEX idx_doc_contract (contract_id),
  INDEX idx_doc_expiry (expiry_date)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;
-- 17. កំណត់ត្រាការរំលឹក (Reminder Logs)
CREATE TABLE IF NOT EXISTS reminder_logs (
  log_id INT AUTO_INCREMENT PRIMARY KEY,
  reminder_type ENUM(
    'invoice_due',
    'contract_expiry',
    'document_expiry'
  ) NOT NULL,
  ref_id INT NOT NULL,
  tenant_id INT NOT NULL,
  channel ENUM('telegram', 'in_app') NOT NULL DEFAULT 'telegram',
  message TEXT NOT NULL,
  status ENUM('sent', 'failed') NOT NULL DEFAULT 'sent',
  error_message VARCHAR(255) NULL,
  sent_date DATE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_daily_reminder (reminder_type, ref_id, sent_date)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;
-- Views
CREATE
OR REPLACE VIEW v_tenant_room_details AS
SELECT
  r.room_id,
  r.room_number,
  r.floor,
  r.status AS room_status,
  t.id AS tenant_id,
  t.name_kh,
  t.name_en,
  t.phone,
  t.telegram,
  c.contract_id,
  c.start_date,
  c.monthly_rent,
  c.deposit_amount,
  i.invoice_id,
  i.invoice_no,
  i.billing_month,
  u.electric_old,
  u.electric_new,
  u.electric_used,
  u.water_old,
  u.water_new,
  u.water_used,
  i.room_fee,
  i.electric_fee,
  i.water_fee,
  i.trash_fee,
  i.wifi_fee,
  i.other_fee,
  i.discount,
  i.total_amount,
  i.paid_amount,
  i.status AS payment_status
FROM
  contracts c
  JOIN rooms r ON c.room_id = r.room_id
  JOIN tenants t ON c.tenant_id = t.id
  LEFT JOIN invoices i ON c.contract_id = i.contract_id
  LEFT JOIN utility_readings u ON i.reading_id = u.reading_id;
CREATE
OR REPLACE VIEW v_tenant_payment_compare AS
SELECT
  r.room_id,
  r.room_number,
  r.floor,
  t.id AS tenant_id,
  t.name_kh,
  t.phone,
  t.telegram,
  c.contract_id,
  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m') AS prev_month,
  COALESCE(prev_inv.status, 'no_invoice') AS prev_status,
  COALESCE(prev_inv.total_amount - prev_inv.paid_amount, 0) AS prev_balance,
  DATE_FORMAT(CURDATE(), '%Y-%m') AS curr_month,
  COALESCE(curr_inv.status, 'no_invoice') AS curr_status,
  COALESCE(curr_inv.total_amount - curr_inv.paid_amount, 0) AS curr_balance,
  (
    COALESCE(prev_inv.total_amount - prev_inv.paid_amount, 0) + COALESCE(curr_inv.total_amount - curr_inv.paid_amount, 0)
  ) AS total_balance_2m
FROM
  contracts c
  JOIN rooms r ON c.room_id = r.room_id
  JOIN tenants t ON c.tenant_id = t.id
  LEFT JOIN invoices prev_inv ON prev_inv.contract_id = c.contract_id
  AND DATE_FORMAT(prev_inv.billing_month, '%Y-%m') = DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m')
  LEFT JOIN invoices curr_inv ON curr_inv.contract_id = c.contract_id
  AND DATE_FORMAT(curr_inv.billing_month, '%Y-%m') = DATE_FORMAT(CURDATE(), '%Y-%m')
WHERE
  c.status = 'active';
-- 13. ចំណាយប្រចាំខែជូនរដ្ឋ និងពន្ធ (State Utilities & Tax Payments)
CREATE TABLE IF NOT EXISTS monthly_bills (
  id INT AUTO_INCREMENT PRIMARY KEY,
  building_id INT NULL,
  bill_type ENUM(
    'electricity',
    'water',
    'tax',
    'trash',
    'internet',
    'other'
  ) NOT NULL,
  billing_month VARCHAR(7) NOT NULL,  -- ទម្រង់ 'YYYY-MM' ឧ. '2026-12'
  invoice_no VARCHAR(100) NULL,  -- លេខវិក្កយបត្រ EDC / PPWSA / លេខបង្កាន់ដៃពន្ធ
  usage_unit DECIMAL(10, 2) NULL DEFAULT 0.00,  -- ចំនួនគីឡូភ្លើង (kWh) ឬម៉ែត្រគូបទឹក (m³) បើមាន
  amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,  -- ទឹកប្រាក់ដើម ($)
  tax_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,  -- ប្រាក់ពន្ធ/VAT ($) បើមាន
  total_amount DECIMAL(12, 2) GENERATED ALWAYS AS (amount + tax_amount) STORED,  -- សរុបស្វ័យប្រវត្តិ
  payment_method ENUM(
    'cash',
    'bank_transfer',
    'aba',
    'wing',
    'acleda',
    'other'
  ) DEFAULT 'bank_transfer',
  paid_date DATE NOT NULL,  -- ថ្ងៃបានបង់ប្រាក់ជាក់ស្តែង
  status ENUM('paid', 'pending') DEFAULT 'paid',
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_mb_building FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE
  SET
    NULL,
    INDEX idx_mb_month (billing_month),
    INDEX idx_mb_type (bill_type),
    INDEX idx_mb_paid_date (paid_date)
);