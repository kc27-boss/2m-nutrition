
import pool from "./db.js";
import jwt from "jsonwebtoken";

const allowedStatuses = [
    "pending",
    "confirmed",
    "processing",
    "shipped",
    "delivered",
    "cancelled"
];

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

function getRequestBody(req) {
    return typeof req.body === "string"
        ? JSON.parse(req.body)
        : req.body || {};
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

        // GET: Retrieve active or archived orders.
        if (req.method === "GET") {
            const showArchived =
                req.query?.archived === "true" ||
                req.query?.archived === "1";

            const [orders] = await pool.execute(`
                SELECT
                    o.id,
                    o.order_number,
                    o.customer_id,
                    o.subtotal,
                    o.delivery_fee,
                    o.total,
                    o.payment_method,
                    o.payment_status,
                    o.order_status,
                    o.delivery_address,
                    o.order_notes,
                    o.created_at,
                    o.updated_at,
                    o.archived_at,
                    c.first_name,
                    c.last_name,
                    c.email,
                    c.phone,
                    c.city,
                    c.country
                FROM orders o
                LEFT JOIN customers c ON c.id = o.customer_id
                WHERE ${
                    showArchived
                        ? "o.archived_at IS NOT NULL"
                        : "o.archived_at IS NULL"
                }
                ORDER BY o.created_at DESC
            `);

            if (orders.length === 0) {
                return res.status(200).json({
                    success: true,
                    orders: []
                });
            }

            const orderIds = orders.map(order => order.id);
            const placeholders = orderIds.map(() => "?").join(",");

            const [items] = await pool.execute(
                `
                SELECT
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
                ORDER BY oi.order_id DESC
                `,
                orderIds
            );

            const itemsByOrder = {};

            for (const item of items) {
                if (!itemsByOrder[item.order_id]) {
                    itemsByOrder[item.order_id] = [];
                }

                itemsByOrder[item.order_id].push(item);
            }

            const formattedOrders = orders.map(order => ({
                ...order,
                items: itemsByOrder[order.id] || []
            }));

            return res.status(200).json({
                success: true,
                orders: formattedOrders
            });
        }

        // DELETE: Permanently delete an archived order and its dependent records.
        if (req.method === "DELETE") {
            const body = getRequestBody(req);
            const orderId = Number(body.id);

            if (!Number.isInteger(orderId) || orderId < 1) {
                return res.status(400).json({
                    success: false,
                    message: "A valid order ID is required."
                });
            }

            const connection = await pool.getConnection();

            try {
                await connection.beginTransaction();

                const [existingOrders] = await connection.execute(
                    `SELECT id FROM orders
                     WHERE id = ? AND archived_at IS NOT NULL
                     LIMIT 1`,
                    [orderId]
                );

                if (existingOrders.length === 0) {
                    await connection.rollback();

                    return res.status(404).json({
                        success: false,
                        message: "Archived order not found."
                    });
                }

                // Delete payment records first.
                await connection.execute(
                    "DELETE FROM payments WHERE order_id = ?",
                    [orderId]
                );

                // Delete order items.
                await connection.execute(
                    "DELETE FROM order_items WHERE order_id = ?",
                    [orderId]
                );

                // Delete the archived order itself.
                const [result] = await connection.execute(
                    `DELETE FROM orders
                     WHERE id = ? AND archived_at IS NOT NULL`,
                    [orderId]
                );

                if (result.affectedRows !== 1) {
                    throw new Error("The archived order could not be deleted.");
                }

                await connection.commit();

                return res.status(200).json({
                    success: true,
                    message: "Archived order permanently deleted."
                });

            } catch (error) {
                await connection.rollback();
                throw error;

            } finally {
                connection.release();
            }
        }
        // PATCH: Update an active order's status.
        if (req.method === "PATCH") {
            const body = getRequestBody(req);

            const orderId = Number(body.id);
            const orderStatus = String(body.order_status || "")
                .toLowerCase();

            if (!Number.isInteger(orderId) || orderId < 1) {
                return res.status(400).json({
                    success: false,
                    message: "A valid order ID is required."
                });
            }

            if (!allowedStatuses.includes(orderStatus)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid order status."
                });
            }

            const [result] = await pool.execute(
                `UPDATE orders
                 SET order_status = ?, updated_at = CURRENT_TIMESTAMP
                 WHERE id = ? AND archived_at IS NULL`,
                [orderStatus, orderId]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Active order not found."
                });
            }

            return res.status(200).json({
                success: true,
                message: "Order status updated successfully.",
                order_status: orderStatus
            });
        }

        // POST: Archive an order.
        if (req.method === "POST") {
            const body = getRequestBody(req);
            const orderId = Number(body.id);

            if (!Number.isInteger(orderId) || orderId < 1) {
                return res.status(400).json({
                    success: false,
                    message: "A valid order ID is required."
                });
            }

            const [result] = await pool.execute(
                `UPDATE orders
                 SET archived_at = CURRENT_TIMESTAMP,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = ? AND archived_at IS NULL`,
                [orderId]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Active order not found or already archived."
                });
            }

            return res.status(200).json({
                success: true,
                message: "Order archived successfully."
            });
        }

        // PUT: Restore an archived order.
        if (req.method === "PUT") {
            const body = getRequestBody(req);
            const orderId = Number(body.id);

            if (!Number.isInteger(orderId) || orderId < 1) {
                return res.status(400).json({
                    success: false,
                    message: "A valid order ID is required."
                });
            }

            const [result] = await pool.execute(
                `UPDATE orders
                 SET archived_at = NULL,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = ? AND archived_at IS NOT NULL`,
                [orderId]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Archived order not found or already restored."
                });
            }

            return res.status(200).json({
                success: true,
                message: "Order restored successfully."
            });
        }

        res.setHeader("Allow", "GET, PATCH, POST, PUT, DELETE");

        return res.status(405).json({
            success: false,
            message: "Method not allowed."
        });

    } catch (error) {
        console.error("Admin orders API error:", error.message);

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
            message: "Unable to process the orders request."
        });
    }
}
