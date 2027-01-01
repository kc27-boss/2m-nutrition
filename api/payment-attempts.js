
import pool from "../lib/db.js";
import { createHash, randomBytes } from "crypto";
import {
    getRequestIp,
    setSecurityHeaders
} from "../lib/security.js";
import { checkRateLimit } from "../lib/rate-limit.js";

function sendError(res, status, message) {
    return res.status(status).json({
        success: false,
        message
    });
}

export default async function handler(req, res) {
    setSecurityHeaders(res);

    if (req.method !== "POST") {
        res.setHeader("Allow", "POST");
        return sendError(res, 405, "Method not allowed.");
    }

    const ip = getRequestIp(req);
    let connection;

    try {
        // Confirm the store is open.
        const [storeRows] = await pool.execute(
            `SELECT setting_value
             FROM settings
             WHERE setting_key = 'store_enabled'
             LIMIT 1`
        );

        if (
            storeRows.length > 0 &&
            String(storeRows[0].setting_value) === "0"
        ) {
            return sendError(
                res,
                503,
                "Our online store is temporarily closed."
            );
        }

        // Rate limit payment-attempt submissions.
        const limit = await checkRateLimit(
            pool,
            "payment_attempt",
            ip,
            {
                windowMs: 15 * 60 * 1000,
                maxAttempts: 10
            }
        );

        if (!limit.allowed) {
            res.setHeader(
                "Retry-After",
                String(limit.retryAfterSeconds)
            );

            return sendError(
                res,
                429,
                "Too many payment attempts. Please try again later."
            );
        }

        const body = req.body || {};

        const customer = {
            firstName: String(body.firstName || "").trim(),
            lastName: String(body.lastName || "").trim(),
            email: String(body.email || "").trim().toLowerCase(),
            phone: String(body.phone || "").trim(),
            address: String(body.address || "").trim(),
            city: String(body.city || "").trim(),
            country: String(body.country || "Uganda").trim()
        };

        const orderNotes = String(body.orderNotes || "").trim();

        if (
            !customer.firstName ||
            !customer.lastName ||
            !customer.email ||
            !customer.phone ||
            !customer.address ||
            !customer.city
        ) {
            return sendError(
                res,
                400,
                "Please complete all required customer and delivery details."
            );
        }

        if (
            customer.firstName.length > 100 ||
            customer.lastName.length > 100 ||
            customer.email.length > 190 ||
            customer.phone.length > 30 ||
            customer.address.length > 500 ||
            customer.city.length > 100 ||
            customer.country.length > 100 ||
            orderNotes.length > 1000
        ) {
            return sendError(
                res,
                400,
                "One or more details are too long."
            );
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) {
            return sendError(
                res,
                400,
                "Please provide a valid email address."
            );
        }

        if (
            !Array.isArray(body.items) ||
            body.items.length === 0 ||
            body.items.length > 50
        ) {
            return sendError(
                res,
                400,
                "Your cart is empty or contains too many items."
            );
        }

        // Require the checkout idempotency key.
        const idempotencyKey = String(
            req.headers["idempotency-key"] || ""
        ).trim();

        if (
            !idempotencyKey ||
            idempotencyKey.length > 128
        ) {
            return sendError(
                res,
                400,
                "Please refresh checkout and try again."
            );
        }

        const idempotencyHash = createHash("sha256")
            .update("2M-MOMO-" + idempotencyKey)
            .digest("hex");

        // Validate and combine duplicate product IDs.
        const quantities = new Map();

        for (const item of body.items) {
            const id = Number(item.id);
            const quantity = Number(item.quantity);

            if (
                !Number.isSafeInteger(id) ||
                id <= 0 ||
                !Number.isSafeInteger(quantity) ||
                quantity <= 0 ||
                quantity > 99
            ) {
                return sendError(
                    res,
                    400,
                    "Your cart contains an invalid product or quantity."
                );
            }

            const combined = (quantities.get(id) || 0) + quantity;

            if (combined > 99) {
                return sendError(
                    res,
                    400,
                    "A product quantity cannot exceed 99."
                );
            }

            quantities.set(id, combined);
        }

        const productIds = [...quantities.keys()]
            .sort((a, b) => a - b);

        connection = await pool.getConnection();
        await connection.beginTransaction();

        // Return the previous attempt for duplicate submissions.
        const [existingAttempts] = await connection.execute(
            `SELECT
                payment_reference,
                payment_status,
                subtotal,
                delivery_fee,
                total,
                currency,
                expires_at
             FROM payment_attempts
             WHERE idempotency_key_hash = ?
             LIMIT 1
             FOR UPDATE`,
            [idempotencyHash]
        );

        if (existingAttempts.length > 0) {
            const existing = existingAttempts[0];

            await connection.commit();

            return res.status(200).json({
                success: true,
                message: "Your payment attempt already exists.",
                paymentAttempt: {
                    paymentReference: existing.payment_reference,
                    statusToken: idempotencyKey,
                    paymentStatus: existing.payment_status,
                    subtotal: Number(existing.subtotal),
                    deliveryFee: Number(existing.delivery_fee),
                    total: Number(existing.total),
                    currency: existing.currency,
                    expiresAt: existing.expires_at
                }
            });
        }

        const placeholders = productIds.map(() => "?").join(",");

        // Lock products to validate current database prices.
        const [products] = await connection.execute(
            `SELECT id, name, price, status
             FROM products
             WHERE id IN (${placeholders})
             ORDER BY id
             FOR UPDATE`,
            productIds
        );

        if (products.length !== productIds.length) {
            throw new Error(
                "One or more products could not be found."
            );
        }

        // Lock inventory for stock validation only.
        // No stock is deducted during payment initiation.
        const [inventoryRows] = await connection.execute(
            `SELECT product_id, quantity_available
             FROM inventory
             WHERE product_id IN (${placeholders})
             ORDER BY product_id
             FOR UPDATE`,
            productIds
        );

        const inventoryMap = new Map(
            inventoryRows.map(row => [
                Number(row.product_id),
                Number(row.quantity_available)
            ])
        );

        let subtotal = 0;

        const attemptItems = products.map(product => {
            const productId = Number(product.id);
            const quantity = quantities.get(productId);
            const available = inventoryMap.get(productId);

            if (product.status !== "active") {
                throw new Error(
                    `${product.name} is currently unavailable.`
                );
            }

            if (available === undefined) {
                throw new Error(
                    `Inventory record missing for ${product.name}.`
                );
            }

            if (available < quantity) {
                throw new Error(
                    `Insufficient stock for ${product.name}. Available quantity: ${available}.`
                );
            }

            const unitPrice = Number(product.price);

            if (!Number.isFinite(unitPrice) || unitPrice < 0) {
                throw new Error(
                    `Invalid price recorded for ${product.name}.`
                );
            }

            const itemSubtotal =
                Math.round(unitPrice * quantity * 100) / 100;

            subtotal += itemSubtotal;

            return {
                id: productId,
                name: product.name,
                quantity,
                unitPrice,
                subtotal: itemSubtotal
            };
        });

        subtotal = Math.round(subtotal * 100) / 100;

        // Delivery fee remains zero until confirmed by the store.
        const deliveryFee = 0;
        const total = subtotal;

        const paymentReference =
            "2MP-" +
            Date.now() +
            "-" +
            randomBytes(4).toString("hex").toUpperCase();

        // Save a payment attempt only.
        // No customer, order, payment or inventory records are created.
        await connection.execute(
            `INSERT INTO payment_attempts
            (
                payment_reference,
                idempotency_key_hash,
                first_name,
                last_name,
                email,
                phone,
                address,
                city,
                country,
                order_notes,
                items_json,
                subtotal,
                delivery_fee,
                total,
                currency,
                payment_status,
                expires_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'UGX',
                    'pending', DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 30 MINUTE))`,
            [
                paymentReference,
                idempotencyHash,
                customer.firstName,
                customer.lastName,
                customer.email,
                customer.phone,
                customer.address,
                customer.city,
                customer.country,
                orderNotes,
                JSON.stringify(attemptItems),
                subtotal,
                deliveryFee,
                total
            ]
        );

        const [savedAttemptRows] = await connection.execute(
            `SELECT expires_at
             FROM payment_attempts
             WHERE payment_reference = ?
             LIMIT 1`,
            [paymentReference]
        );

        if (!savedAttemptRows.length) {
            throw new Error("Could not retrieve payment expiry.");
        }

        const expiresAt = savedAttemptRows[0].expires_at;

        await connection.commit();

        return res.status(201).json({
            success: true,
            message: "Payment instructions are ready.",
            paymentAttempt: {
                paymentReference,
                statusToken: idempotencyKey,
                paymentStatus: "pending",
                subtotal,
                deliveryFee,
                total,
                currency: "UGX",
                expiresAt,
                expiresInMinutes: 30
            }
        });

    } catch (error) {
        if (connection) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error(
                    "Payment attempt rollback error:",
                    rollbackError
                );
            }
        }

        console.error("Payment attempt API error:", error);

        const message = error.message || "";

        const clientError =
            message.includes("could not be found") ||
            message.includes("unavailable") ||
            message.includes("Insufficient stock") ||
            message.includes("Invalid price") ||
            message.includes("Inventory record missing");

        return sendError(
            res,
            clientError ? 400 : 500,
            clientError
                ? message
                : "Unable to start your payment. Please try again."
        );

    } finally {
        if (connection) {
            connection.release();
        }
    }
}
