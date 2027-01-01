-- Safe schema upgrade: preserve existing rows and add administrator attribution.
-- Run only after the database backup and migration script checks.

ALTER TABLE stock_movements
    ADD COLUMN IF NOT EXISTS admin_id INT NULL AFTER product_id,
    ADD COLUMN IF NOT EXISTS balance_after INT NULL AFTER quantity;

CREATE INDEX IF NOT EXISTS idx_stock_admin
    ON stock_movements (admin_id);

CREATE INDEX IF NOT EXISTS idx_payments_status
    ON payments (payment_status);

CREATE INDEX IF NOT EXISTS idx_orders_payment_status
    ON orders (payment_status);
