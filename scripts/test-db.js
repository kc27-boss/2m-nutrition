import dotenv from "dotenv";
import pool from "../lib/db.js";

dotenv.config();

async function testDatabase() {
    let connection;

    try {
        console.log("\n========== 2M NUTRITION DATABASE TEST ==========");

        connection = await pool.getConnection();

        console.log("Database connection: SUCCESS");

        const [database] = await connection.query(
            "SELECT DATABASE() AS database_name"
        );

        console.log("Database:", database[0].database_name);

        const checks = [
            ["products", "SELECT COUNT(*) AS total FROM products"],
            ["inventory", "SELECT COUNT(*) AS total FROM inventory"],
            ["admins", "SELECT COUNT(*) AS total FROM admins"],
            ["customers", "SELECT COUNT(*) AS total FROM customers"],
            ["orders", "SELECT COUNT(*) AS total FROM orders"],
            ["payments", "SELECT COUNT(*) AS total FROM payments"]
        ];

        for (const [name, query] of checks) {
            const [rows] = await connection.query(query);
            console.log(`${name}: ${rows[0].total} records`);
        }

        console.log("\nDatabase test completed successfully.");

    } catch (error) {
        console.error("\nDATABASE TEST FAILED");
        console.error("Error:", error.message);
        process.exitCode = 1;

    } finally {
        if (connection) connection.release();
        await pool.end();
    }
}

testDatabase();
