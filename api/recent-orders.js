
import pool from "./db.js";
import jwt from "jsonwebtoken";

export default async function handler(req, res) {

    res.setHeader("Cache-Control", "no-store");

    if (req.method !== "GET") {
        return res.status(405).json({
            success: false,
            message: "Method not allowed."
        });
    }

    try {

        // VERIFY ADMIN SESSION
        const cookies = (req.headers.cookie || "")
            .split(";")
            .reduce((result, cookie) => {
                const [key, ...value] = cookie.trim().split("=");

                if (key) {
                    result[key] = value.join("=");
                }

                return result;
            }, {});

        const token = cookies.admin_token;

        if (!token || !process.env.JWT_SECRET) {
            return res.status(401).json({
                success: false,
                message: "Authentication required."
            });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // CHECK ADMIN ACCOUNT
        const [admins] = await pool.execute(
            "SELECT id, status FROM admins WHERE id = ? LIMIT 1",
            [decoded.id]
        );

        if (!admins.length || admins[0].status !== "active") {
            return res.status(401).json({
                success: false,
                message: "Administrator access denied."
            });
        }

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
