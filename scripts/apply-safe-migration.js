import mysql from "mysql2/promise";
import dotenv from "dotenv";
import fs from "fs";

dotenv.config();

const database = process.env.DB_NAME;

if (database !== "2m_nutrition") {
    throw new Error("Safety stop: DB_NAME must be 2m_nutrition.");
}

const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database,
    port: Number(process.env.DB_PORT || 4000),
    ssl: {
        ca: fs.readFileSync("isrgrootx1.pem"),
        minVersion: "TLSv1.2",
        rejectUnauthorized: true
    }
});

try {
    const [adminColumn] = await connection.query(`
        SELECT COLUMN_NAME
        FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'stock_movements'
          AND COLUMN_NAME = 'admin_id'
    `);

    if (!adminColumn.length) {
        await connection.query(
            "ALTER TABLE stock_movements ADD COLUMN admin_id INT NULL"
        );
        console.log("Added stock_movements.admin_id");
    } else {
        console.log("stock_movements.admin_id already exists");
    }

    const [balanceColumn] = await connection.query(`
        SELECT COLUMN_NAME
        FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'stock_movements'
          AND COLUMN_NAME = 'balance_after'
    `);

    if (!balanceColumn.length) {
        await connection.query(
            "ALTER TABLE stock_movements ADD COLUMN balance_after INT NULL"
        );
        console.log("Added stock_movements.balance_after");
    } else {
        console.log("stock_movements.balance_after already exists");
    }

    const [stockIndex] = await connection.query(`
        SELECT INDEX_NAME
        FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'stock_movements'
          AND INDEX_NAME = 'idx_stock_admin'
    `);

    if (!stockIndex.length) {
        await connection.query(
            "ALTER TABLE stock_movements ADD INDEX idx_stock_admin (admin_id)"
        );
        console.log("Added idx_stock_admin");
    }

    const [paymentIndex] = await connection.query(`
        SELECT INDEX_NAME
        FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'payments'
          AND INDEX_NAME = 'idx_payments_status'
    `);

    if (!paymentIndex.length) {
        await connection.query(
            "ALTER TABLE payments ADD INDEX idx_payments_status (payment_status)"
        );
        console.log("Added idx_payments_status");
    }

    const [orderIndex] = await connection.query(`
        SELECT INDEX_NAME
        FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'orders'
          AND INDEX_NAME = 'idx_orders_payment_status'
    `);

    if (!orderIndex.length) {
        await connection.query(
            "ALTER TABLE orders ADD INDEX idx_orders_payment_status (payment_status)"
        );
        console.log("Added idx_orders_payment_status");
    }

    console.log("SAFE MIGRATION COMPLETED");
} finally {
    await connection.end();
}
