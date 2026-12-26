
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

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // CHECK ADMIN STATUS
        const [admins] = await pool.execute(
            `SELECT id, status
             FROM admins
             WHERE id = ?
             LIMIT 1`,
            [decoded.id]
        );

        if (!admins.length || admins[0].status !== "active") {
            return res.status(401).json({
                success: false,
                message: "Administrator access denied."
            });
        }

        // GET TOTAL PRODUCTS
        const [products] = await pool.query(
            "SELECT COUNT(*) AS total FROM products"
        );

        // GET TOTAL ORDERS
        const [orders] = await pool.query(
            "SELECT COUNT(*) AS total FROM orders"
        );

        // GET TOTAL CUSTOMERS
        const [customers] = await pool.query(
            "SELECT COUNT(*) AS total FROM customers"
        );

        // GET REVENUE FROM PAID ORDERS
        const [revenue] = await pool.query(
            `SELECT COALESCE(SUM(total), 0) AS total
             FROM orders
             WHERE payment_status = 'paid'`
        );

        return res.status(200).json({
            success: true,
            statistics: {
                products: Number(products[0].total),
                orders: Number(orders[0].total),
                customers: Number(customers[0].total),
                revenue: Number(revenue[0].total)
            }
        });

    } catch (error) {

        console.error("Dashboard statistics error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to load dashboard statistics."
        });

    }
}
