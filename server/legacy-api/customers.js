
import pool from "./db.js";
import jwt from "jsonwebtoken";

async function verifyAdmin(req) {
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
        return false;
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const [admins] = await pool.execute(
        "SELECT id, status FROM admins WHERE id = ? LIMIT 1",
        [decoded.id]
    );

    return admins.length > 0 && admins[0].status === "active";
}

export default async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store");

    try {
        const authenticated = await verifyAdmin(req);

        if (!authenticated) {
            return res.status(401).json({
                success: false,
                message: "Administrator authentication required."
            });
        }

        if (req.method !== "GET") {
            res.setHeader("Allow", "GET");

            return res.status(405).json({
                success: false,
                message: "Method not allowed."
            });
        }

        // CUSTOMER PROFILE AND ORDER HISTORY
        const customerId = req.query?.id
            ? Number(req.query.id)
            : null;

        if (customerId !== null) {
            if (!Number.isInteger(customerId) || customerId < 1) {
                return res.status(400).json({
                    success: false,
                    message: "A valid customer ID is required."
                });
            }

            const [customers] = await pool.execute(
                `SELECT
                    id,
                    first_name,
                    last_name,
                    email,
                    phone,
                    address,
                    city,
                    country,
                    created_at,
                    updated_at
                FROM customers
                WHERE id = ?
                LIMIT 1`,
                [customerId]
            );

            if (customers.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Customer not found."
                });
            }

            const [orders] = await pool.execute(
                `SELECT
                    id,
                    order_number,
                    subtotal,
                    delivery_fee,
                    total,
                    payment_method,
                    payment_status,
                    order_status,
                    delivery_address,
                    order_notes,
                    created_at
                FROM orders
                WHERE customer_id = ?
                ORDER BY created_at DESC`,
                [customerId]
            );

            if (orders.length > 0) {
                const orderIds = orders.map(order => order.id);
                const placeholders = orderIds.map(() => "?").join(",");

                const [items] = await pool.execute(
                    `SELECT
                        oi.id,
                        oi.order_id,
                        oi.product_id,
                        oi.quantity,
                        oi.unit_price,
                        oi.subtotal,
                        p.name AS product_name
                    FROM order_items oi
                    LEFT JOIN products p ON p.id = oi.product_id
                    WHERE oi.order_id IN (${placeholders})
                    ORDER BY oi.order_id DESC`,
                    orderIds
                );

                const itemsByOrder = {};

                for (const item of items) {
                    if (!itemsByOrder[item.order_id]) {
                        itemsByOrder[item.order_id] = [];
                    }

                    itemsByOrder[item.order_id].push(item);
                }

                for (const order of orders) {
                    order.items = itemsByOrder[order.id] || [];
                }
            }

            return res.status(200).json({
                success: true,
                customer: customers[0],
                orders
            });
        }

        // CUSTOMER LIST WITH ORDER STATISTICS
        const [customers] = await pool.query(`
            SELECT
                c.id,
                c.first_name,
                c.last_name,
                c.email,
                c.phone,
                c.address,
                c.city,
                c.country,
                c.created_at,
                c.updated_at,
                COUNT(o.id) AS order_count,
                COALESCE(
                    SUM(
                        CASE
                            WHEN LOWER(COALESCE(o.order_status, ''))
                                <> 'cancelled'
                            THEN o.total
                            ELSE 0
                        END
                    ),
                    0
                ) AS total_spent,
                MAX(o.created_at) AS last_order_at
            FROM customers c
            LEFT JOIN orders o ON o.customer_id = c.id
            GROUP BY
                c.id,
                c.first_name,
                c.last_name,
                c.email,
                c.phone,
                c.address,
                c.city,
                c.country,
                c.created_at,
                c.updated_at
            ORDER BY c.created_at DESC
        `);

        const [stats] = await pool.query(`
            SELECT
                COUNT(*) AS total_customers,
                SUM(
                    CASE
                        WHEN created_at >= DATE_SUB(
                            CURRENT_TIMESTAMP,
                            INTERVAL 30 DAY
                        )
                        THEN 1
                        ELSE 0
                    END
                ) AS new_customers
            FROM customers
        `);

        const [orderStats] = await pool.query(`
            SELECT COUNT(DISTINCT customer_id) AS customers_with_orders
            FROM orders
            WHERE customer_id IS NOT NULL
        `);

        return res.status(200).json({
            success: true,
            customers,
            stats: {
                totalCustomers: Number(stats[0].total_customers || 0),
                newCustomers: Number(stats[0].new_customers || 0),
                customersWithOrders: Number(
                    orderStats[0].customers_with_orders || 0
                )
            }
        });

    } catch (error) {
        console.error("Admin customers API error:", error.message);

        if (
            error.name === "JsonWebTokenError" ||
            error.name === "TokenExpiredError"
        ) {
            return res.status(401).json({
                success: false,
                message: "Your admin session is invalid or expired."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to process the customers request."
        });
    }
}
