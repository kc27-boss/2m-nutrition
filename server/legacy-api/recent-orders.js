
import pool from "./db.js";
import { requireAdmin } from "../../lib/admin-auth.js";
import { setSecurityHeaders } from "../../lib/security.js";

export default async function handler(req, res) {

    setSecurityHeaders(res);

    if (req.method !== "GET") {
        return res.status(405).json({
            success: false,
            message: "Method not allowed."
        });
    }

    try {

        const admin = await requireAdmin(req, res);
        if (!admin) return;

        // FETCH LATEST ORDERS
        const [orders] = await pool.query(`
            SELECT
                id,
                order_number,
                total,
                payment_status,
                order_status,
                created_at
            FROM orders
            ORDER BY created_at DESC
            LIMIT 10
        `);

        return res.status(200).json({
            success: true,
            orders: orders
        });

    } catch (error) {

        console.error("Recent orders error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to load recent orders."
        });

    }
}
