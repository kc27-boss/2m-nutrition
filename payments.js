import pool from "./db.js";
import { requireAdmin } from "../../lib/admin-auth.js";
import { getRequestIp, setSecurityHeaders } from "../../lib/security.js";

const PAYMENT_STATUSES = ["pending", "successful", "failed", "refunded"];

export default async function handler(req, res) {
    setSecurityHeaders(res);

    const admin = await requireAdmin(req, res, ["super_admin", "manager"]);
    if (!admin) return;

    if (req.method === "GET") {
        try {
            const [payments] = await pool.query(`
                SELECT
                    p.id,
                    p.order_id,
                    p.payment_reference,
                    p.payment_method,
                    p.amount,
                    p.currency,
                    p.payment_status,
                    p.transaction_reference,
                    p.created_at,
                    p.updated_at,
                    o.order_number
                FROM payments p
                LEFT JOIN orders o ON o.id = p.order_id
                ORDER BY p.created_at DESC
                LIMIT 500
            `);

            return res.status(200).json({
                success: true,
                payments
            });
        } catch (error) {
            console.error("Payment reconciliation load error:", error.message);
            return res.status(500).json({
                success: false,
                message: "Unable to load payment records."
            });
        }
    }

    if (req.method === "PATCH") {
        const body = req.body || {};
        const paymentId = Number(body.id);
        const paymentStatus = String(body.payment_status || "").toLowerCase();

        if (!Number.isSafeInteger(paymentId) || paymentId <= 0) {
            return res.status(400).json({
                success: false,
                message: "A valid payment ID is required."
            });
        }

        if (!PAYMENT_STATUSES.includes(paymentStatus)) {
            return res.status(400).json({
                success: false,
                message: "A valid payment status is required."
            });
        }

        let connection;

        try {
            connection = await pool.getConnection();
            await connection.beginTransaction();

            const [payments] = await connection.execute(
                `SELECT id, order_id
                 FROM payments
                 WHERE id = ?
                 LIMIT 1
                 FOR UPDATE`,
                [paymentId]
            );

            if (!payments.length) {
                await connection.rollback();
                return res.status(404).json({
                    success: false,
                    message: "Payment record not found."
                });
            }

            await connection.execute(
                `UPDATE payments
                 SET payment_status = ?, updated_at = CURRENT_TIMESTAMP
                 WHERE id = ?`,
                [paymentStatus, paymentId]
            );

            const orderPaymentStatus = paymentStatus === "successful"
                ? "paid"
                : paymentStatus === "refunded"
                    ? "refunded"
                    : paymentStatus === "failed"
                        ? "failed"
                        : "pending";

            await connection.execute(
                `UPDATE orders
                 SET payment_status = ?, updated_at = CURRENT_TIMESTAMP
                 WHERE id = ?`,
                [orderPaymentStatus, payments[0].order_id]
            );

            await connection.execute(
                `INSERT INTO activity_logs
                 (admin_id, action, description, ip_address)
                 VALUES (?, 'PAYMENT_STATUS_UPDATED', ?, ?)`,
                [
                    admin.id,
                    `Reconciled payment ID ${paymentId} for order ID ${payments[0].order_id} as ${paymentStatus}.`,
                    getRequestIp(req)
                ]
            );

            await connection.commit();

            return res.status(200).json({
                success: true,
                message: "Payment status reconciled successfully."
            });
        } catch (error) {
            if (connection) await connection.rollback();
            console.error("Payment reconciliation error:", error.message);
            return res.status(500).json({
                success: false,
                message: "Unable to reconcile the payment."
            });
        } finally {
            if (connection) connection.release();
        }
    }

    res.setHeader("Allow", "GET, PATCH");
    return res.status(405).json({
        success: false,
        message: "Method not allowed."
    });
}
