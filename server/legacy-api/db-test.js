
import pool from "./db.js";

export default async function handler(req, res) {
    try {
        const [rows] = await pool.query(
            "SELECT DATABASE() AS database_name"
        );

        return res.status(200).json({
            success: true,
            message: "Database connection successful!",
            database: rows[0].database_name
        });

    } catch (error) {
        console.error("Database connection failed:", error.message);

        return res.status(500).json({
            success: false,
            message: "Database connection failed."
        });
    }
}
