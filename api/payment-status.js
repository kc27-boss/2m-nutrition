import pool from "../lib/db.js";
import { createHash } from "crypto";
import {
    getRequestIp,
    setSecurityHeaders
} from "../lib/security.js";
import { checkRateLimit } from "../lib/rate-limit.js";

export default async function handler(req, res) {
    setSecurityHeaders(res);

    if (req.method !== "POST") {
        res.setHeader("Allow", "POST");

        return res.status(405).json({
            success: false,
            message: "Method not allowed."
        });
    }

    try {
        const {
            paymentReference,
            statusToken
        } = req.body || {};

        if (
            typeof paymentReference !== "string" ||
            typeof statusToken !== "string" ||
            !paymentReference.trim() ||
            !statusToken.trim() ||
            paymentReference.length > 80 ||
            statusToken.length > 128
        ) {
            return res.status(400).json({
                success: false,
                message: "A valid payment reference and status token are required."
            });
        }

        const reference = paymentReference.trim();
        const token = statusToken.trim();

        const rateLimit = await checkRateLimit(
            pool,
            "payment_status",
            getRequestIp(req),
            {
                windowMs: 15 * 60 * 1000,
                maxAttempts: 200
            }
        );

        if (!rateLimit.allowed) {
            res.setHeader(
                "Retry-After",
                String(rateLimit.retryAfterSeconds)
            );

            return res.status(429).json({
                success: false,
                message: "Too many status checks. Please wait before trying again."
            });
        }

        const tokenHash = createHash("sha256")
            .update("2M-MOMO-" + token)
            .digest("hex");

        // Expire this attempt only when its reference and private token match.
        await pool.execute(
            `UPDATE payment_attempts
             SET payment_status = 'expired'
             WHERE payment_reference = ?
               AND idempotency_key_hash = ?
               AND payment_status = 'pending'
               AND expires_at IS NOT NULL
               AND expires_at <= CURRENT_TIMESTAMP`,
            [reference, tokenHash]
        );

        const [rows] = await pool.execute(
            `SELECT
                pa.payment_status AS attempt_status,
                pa.total AS attempt_total,
                pa.currency AS attempt_currency,
                p.payment_status AS recorded_payment_status,
                p.amount AS recorded_payment_amount,
                p.currency AS recorded_payment_currency,
                o.order_number,
                o.total AS order_total,
                o.payment_method,
                o.payment_status AS order_payment_status,
                o.order_status
             FROM payment_attempts pa
             LEFT JOIN payments p
                ON p.payment_reference = pa.payment_reference
             LEFT JOIN orders o
                ON o.id = p.order_id
             WHERE pa.payment_reference = ?
               AND pa.idempotency_key_hash = ?
             LIMIT 1`,
            [reference, tokenHash]
        );

        if (!rows.length) {
            return res.status(404).json({
                success: false,
                message: "Payment status not found."
            });
        }

        const attempt = rows[0];

        if (attempt.attempt_status === "pending") {
            return res.status(200).json({
                success: true,
                paymentStatus: "pending"
            });
        }

        if (
            attempt.attempt_status === "rejected" ||
            attempt.attempt_status === "expired"
        ) {
            return res.status(200).json({
                success: true,
                paymentStatus: attempt.attempt_status
            });
        }

        if (attempt.attempt_status !== "verified") {
            return res.status(500).json({
                success: false,
                message: "Payment status could not be confirmed."
            });
        }

        // A verified attempt must have a matching successful payment
        // and a paid order before order details are disclosed.
        const amountsMatch =
            Math.round(Number(attempt.attempt_total) * 100) ===
                Math.round(Number(attempt.recorded_payment_amount) * 100) &&
            Math.round(Number(attempt.attempt_total) * 100) ===
                Math.round(Number(attempt.order_total) * 100);

        if (
            attempt.recorded_payment_status !== "successful" ||
            attempt.order_payment_status !== "paid" ||
            !attempt.order_number ||
            attempt.payment_method !== "Mobile Money" ||
            attempt.recorded_payment_currency !== attempt.attempt_currency ||
            !amountsMatch
        ) {
            console.error(
                "Payment status consistency check failed for:",
                reference
            );

            return res.status(500).json({
                success: false,
                message: "Payment status could not be confirmed. Please contact 2M Nutrition."
            });
        }

        return res.status(200).json({
            success: true,
            paymentStatus: "verified",
            order: {
                orderNumber: attempt.order_number,
                total: Number(attempt.order_total),
                paymentMethod: attempt.payment_method,
                paymentStatus: attempt.order_payment_status,
                orderStatus: attempt.order_status
            }
        });

    } catch (error) {
        console.error("Payment status API error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to check payment status right now. Please try again."
        });
    }
}