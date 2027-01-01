
import pool from "./db.js";
import { requireAdmin } from "../../lib/admin-auth.js";
import {
    getRequestIp,
    setSecurityHeaders
} from "../../lib/security.js";
import { randomBytes } from "crypto";

const ALLOWED_ROLES = ["super_admin", "manager"];

function responseError(res, status, message) {
    return res.status(status).json({
        success: false,
        message
    });
}

function parseItems(value) {
    const items = typeof value === "string"
        ? JSON.parse(value)
        : value;

    if (!Array.isArray(items) || items.length === 0) {
        throw new Error("Invalid payment attempt item data.");
    }

    return items;
}

export default async function handler(req, res) {
    setSecurityHeaders(res);

    let admin;

    try {
        admin = await requireAdmin(req, res, ALLOWED_ROLES);
    } catch (error) {
        console.error("Payment attempt admin authentication error:", error);
        return responseError(res, 500, "Unable to authenticate administrator.");
    }

    if (!admin) return;

    // GET: Load pending Mobile Money payment attempts.
    if (req.method === "GET") {
        try {
            // Expire old attempts automatically.
            await pool.execute(
                `UPDATE payment_attempts
                 SET payment_status = 'expired'
                 WHERE payment_status = 'pending'
                   AND expires_at IS NOT NULL
                   AND expires_at <= CURRENT_TIMESTAMP`
            );

            const [attempts] = await pool.execute(
                `SELECT
                    id,
                    payment_reference,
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
                    customer_transaction_reference,
                    expires_at,
                    created_at
                 FROM payment_attempts
                 WHERE payment_status = 'pending'
                 ORDER BY created_at ASC
                 LIMIT 300`
            );

            const result = attempts.map(attempt => ({
                ...attempt,
                items: parseItems(attempt.items_json),
                subtotal: Number(attempt.subtotal),
                delivery_fee: Number(attempt.delivery_fee),
                total: Number(attempt.total)
            }));

            return res.status(200).json({
                success: true,
                attempts: result
            });

        } catch (error) {
            console.error("Payment attempts load error:", error);

            return responseError(
                res,
                500,
                "Unable to load pending payment attempts."
            );
        }
    }

    // PATCH: Verify or reject an attempt.
    if (req.method === "PATCH") {
        const body = typeof req.body === "string"
            ? JSON.parse(req.body)
            : req.body || {};

        const paymentReference = String(
            body.paymentReference || ""
        ).trim();

        const action = String(body.action || "").toLowerCase();

        const transactionReference = String(
            body.transactionReference || ""
        ).trim();

        const verificationNote = String(
            body.verificationNote || ""
        ).trim();

        if (
            !paymentReference ||
            paymentReference.length > 80
        ) {
            return responseError(
                res,
                400,
                "A valid payment reference is required."
            );
        }

        if (!["verify", "reject"].includes(action)) {
            return responseError(
                res,
                400,
                "Choose verify or reject."
            );
        }

        if (action === "verify") {
            if (
                !transactionReference ||
                transactionReference.length > 150
            ) {
                return responseError(
                    res,
                    400,
                    "Enter the transaction reference from the MTN merchant record."
                );
            }

            if (
                body.confirmedAmount === undefined ||
                !Number.isFinite(Number(body.confirmedAmount))
            ) {
                return responseError(
                    res,
                    400,
                    "Enter the amount confirmed in the MTN merchant record."
                );
            }
        }

        if (verificationNote.length > 1000) {
            return responseError(
                res,
                400,
                "The verification note is too long."
            );
        }

        let connection;

        try {
            connection = await pool.getConnection();
            await connection.beginTransaction();

            const [attemptRows] = await connection.execute(
                `SELECT *
                 FROM payment_attempts
                 WHERE payment_reference = ?
                 LIMIT 1
                 FOR UPDATE`,
                [paymentReference]
            );

            if (!attemptRows.length) {
                await connection.rollback();

                return responseError(
                    res,
                    404,
                    "Payment attempt not found."
                );
            }

            const attempt = attemptRows[0];

            if (attempt.payment_status !== "pending") {
                await connection.rollback();

                return responseError(
                    res,
                    409,
                    `This payment attempt is already ${attempt.payment_status}.`
                );
            }

            if (
                attempt.expires_at &&
                new Date(attempt.expires_at).getTime() <= Date.now()
            ) {
                await connection.execute(
                    `UPDATE payment_attempts
                     SET payment_status = 'expired'
                     WHERE id = ?`,
                    [attempt.id]
                );

                await connection.commit();

                return responseError(
                    res,
                    410,
                    "This payment attempt has expired."
                );
            }

            // REJECT: No order, payment record or stock deduction.
            if (action === "reject") {
                await connection.execute(
                    `UPDATE payment_attempts
                     SET
                        payment_status = 'rejected',
                        verified_by_admin_id = ?,
                        verified_at = CURRENT_TIMESTAMP,
                        verification_note = ?
                     WHERE id = ?`,
                    [
                        admin.id,
                        verificationNote || "Rejected by administrator.",
                        attempt.id
                    ]
                );

                await connection.execute(
                    `INSERT INTO activity_logs
                     (admin_id, action, description, ip_address)
                     VALUES (?, 'MOBILE_MONEY_ATTEMPT_REJECTED', ?, ?)`,
                    [
                        admin.id,
                        `Rejected Mobile Money attempt ${paymentReference}.`,
                        getRequestIp(req)
                    ]
                );

                await connection.commit();

                return res.status(200).json({
                    success: true,
                    message: "Payment attempt rejected. No order was created."
                });
            }

            // VERIFY: The admin must confirm the exact amount.
            const expectedAmount = Number(attempt.total);
            const confirmedAmount = Number(body.confirmedAmount);

            if (
                !Number.isFinite(expectedAmount) ||
                Math.round(expectedAmount * 100) !==
                Math.round(confirmedAmount * 100)
            ) {
                await connection.rollback();

                return responseError(
                    res,
                    400,
                    "The confirmed MTN amount does not match the payment attempt total."
                );
            }

            // Check transaction reference has not already been used.
            const [duplicateAttempts] = await connection.execute(
                `SELECT id
                 FROM payment_attempts
                 WHERE customer_transaction_reference = ?
                 LIMIT 1`,
                [transactionReference]
            );

            const [duplicatePayments] = await connection.execute(
                `SELECT id
                 FROM payments
                 WHERE transaction_reference = ?
                 LIMIT 1`,
                [transactionReference]
            );

            if (
                duplicateAttempts.length > 0 ||
                duplicatePayments.length > 0
            ) {
                await connection.rollback();

                return responseError(
                    res,
                    409,
                    "This MTN transaction reference has already been recorded."
                );
            }

            const items = parseItems(attempt.items_json);

            // Validate the saved product snapshot.
            const productIds = items.map(item => Number(item.id));

            if (
                productIds.some(id => !Number.isSafeInteger(id) || id <= 0) ||
                new Set(productIds).size !== productIds.length
            ) {
                throw new Error("Invalid product data in payment attempt.");
            }

            productIds.sort((a, b) => a - b);

            const placeholders = productIds.map(() => "?").join(",");

            // Lock products and inventory in a consistent order.
            const [products] = await connection.execute(
                `SELECT id, name, status
                 FROM products
                 WHERE id IN (${placeholders})
                 ORDER BY id
                 FOR UPDATE`,
                productIds
            );

            if (products.length !== productIds.length) {
                throw new Error(
                    "A product in this payment attempt no longer exists."
                );
            }

            const productMap = new Map(
                products.map(product => [
                    Number(product.id),
                    product
                ])
            );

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

            // Confirm all products and stock before creating an order.
            const validatedItems = items.map(item => {
                const productId = Number(item.id);
                const quantity = Number(item.quantity);
                const product = productMap.get(productId);
                const available = inventoryMap.get(productId);
                const unitPrice = Number(item.unitPrice);
                const itemSubtotal = Number(item.subtotal);

                if (!product || product.status !== "active") {
                    throw new Error(
                        `Product ${item.name || productId} is unavailable.`
                    );
                }

                if (
                    !Number.isSafeInteger(quantity) ||
                    quantity <= 0 ||
                    quantity > 99
                ) {
                    throw new Error("Invalid product quantity.");
                }

                if (available === undefined || available < quantity) {
                    throw new Error(
                        `Insufficient stock for ${product.name}. Available quantity: ${available ?? 0}.`
                    );
                }

                if (
                    !Number.isFinite(unitPrice) ||
                    unitPrice < 0 ||
                    !Number.isFinite(itemSubtotal) ||
                    Math.round(unitPrice * quantity * 100) !==
                    Math.round(itemSubtotal * 100)
                ) {
                    throw new Error(
                        `Invalid saved price for ${product.name}.`
                    );
                }

                return {
                    productId,
                    name: product.name,
                    quantity,
                    unitPrice,
                    subtotal: itemSubtotal,
                    newStock: available - quantity
                };
            });

            // Recalculate from the saved item snapshots.
            const calculatedSubtotal = Math.round(
                validatedItems.reduce(
                    (sum, item) => sum + item.subtotal,
                    0
                ) * 100
            ) / 100;

            const deliveryFee = Number(attempt.delivery_fee);
            const calculatedTotal = Math.round(
                (calculatedSubtotal + deliveryFee) * 100
            ) / 100;

            if (
                !Number.isFinite(deliveryFee) ||
                deliveryFee < 0 ||
                Math.round(calculatedTotal * 100) !==
                Math.round(expectedAmount * 100)
            ) {
                throw new Error(
                    "The saved item totals and delivery fee do not match the payment amount."
                );
            }

            // Find or create the customer.
            const [customerRows] = await connection.execute(
                `SELECT id
                 FROM customers
                 WHERE email = ?
                 ORDER BY id ASC
                 LIMIT 1
                 FOR UPDATE`,
                [attempt.email]
            );

            let customerId;

            if (customerRows.length > 0) {
                customerId = customerRows[0].id;

                await connection.execute(
                    `UPDATE customers
                     SET
                        first_name = ?,
                        last_name = ?,
                        phone = ?,
                        address = ?,
                        city = ?,
                        country = ?,
                        updated_at = CURRENT_TIMESTAMP
                     WHERE id = ?`,
                    [
                        attempt.first_name,
                        attempt.last_name,
                        attempt.phone,
                        attempt.address,
                        attempt.city,
                        attempt.country,
                        customerId
                    ]
                );
            } else {
                const [customerResult] = await connection.execute(
                    `INSERT INTO customers
                     (
                        first_name,
                        last_name,
                        email,
                        phone,
                        address,
                        city,
                        country
                     )
                     VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    [
                        attempt.first_name,
                        attempt.last_name,
                        attempt.email,
                        attempt.phone,
                        attempt.address,
                        attempt.city,
                        attempt.country
                    ]
                );

                customerId = customerResult.insertId;
            }

            const orderNumber =
                "2MN-" +
                Date.now() +
                "-" +
                randomBytes(3).toString("hex").toUpperCase();

            const deliveryAddress = [
                attempt.address,
                attempt.city,
                attempt.country
            ].join(", ");

            const notes = [
                String(attempt.order_notes || "").trim(),
                `MTN Mobile Money transaction: ${transactionReference}`,
                "Mobile Money payment verified by administrator.",
                "Delivery fee: To be confirmed by 2M Nutrition."
            ].filter(Boolean).join("\n");

            // Create a paid order only after verification.
            const [orderResult] = await connection.execute(
                `INSERT INTO orders
                 (
                    order_number,
                    customer_id,
                    subtotal,
                    delivery_fee,
                    total,
                    payment_method,
                    payment_status,
                    order_status,
                    delivery_address,
                    order_notes
                 )
                 VALUES (?, ?, ?, ?, ?, 'Mobile Money',
                         'paid', 'pending', ?, ?)`,
                [
                    orderNumber,
                    customerId,
                    calculatedSubtotal,
                    Number(attempt.delivery_fee),
                    expectedAmount,
                    deliveryAddress,
                    notes
                ]
            );

            const orderId = orderResult.insertId;

            // Create the successful payment record.
            await connection.execute(
                `INSERT INTO payments
                 (
                    order_id,
                    payment_reference,
                    payment_method,
                    amount,
                    currency,
                    payment_status,
                    transaction_reference
                 )
                 VALUES (?, ?, 'Mobile Money', ?, ?, 'successful', ?)`,
                [
                    orderId,
                    paymentReference,
                    expectedAmount,
                    attempt.currency || "UGX",
                    transactionReference
                ]
            );

            // Create order items and deduct stock.
            for (const item of validatedItems) {
                await connection.execute(
                    `INSERT INTO order_items
                     (order_id, product_id, quantity, unit_price, subtotal)
                     VALUES (?, ?, ?, ?, ?)`,
                    [
                        orderId,
                        item.productId,
                        item.quantity,
                        item.unitPrice,
                        item.subtotal
                    ]
                );

                const [stockUpdate] = await connection.execute(
                    `UPDATE inventory
                     SET quantity_available = ?
                     WHERE product_id = ?
                       AND quantity_available >= ?`,
                    [
                        item.newStock,
                        item.productId,
                        item.quantity
                    ]
                );

                if (stockUpdate.affectedRows !== 1) {
                    throw new Error(
                        `Could not update inventory for ${item.name}.`
                    );
                }

                const [productUpdate] = await connection.execute(
                    `UPDATE products
                     SET stock_quantity = ?
                     WHERE id = ?`,
                    [
                        item.newStock,
                        item.productId
                    ]
                );

                if (productUpdate.affectedRows !== 1) {
                    throw new Error(
                        `Could not synchronize stock for ${item.name}.`
                    );
                }
            }

            // Mark the original payment attempt as verified.
            await connection.execute(
                `UPDATE payment_attempts
                 SET
                    payment_status = 'verified',
                    customer_transaction_reference = ?,
                    verified_by_admin_id = ?,
                    verified_at = CURRENT_TIMESTAMP,
                    verification_note = ?
                 WHERE id = ?
                   AND payment_status = 'pending'`,
                [
                    transactionReference,
                    admin.id,
                    verificationNote || "Verified against MTN merchant transaction record.",
                    attempt.id
                ]
            );

            await connection.execute(
                `INSERT INTO activity_logs
                 (admin_id, action, description, ip_address)
                 VALUES (?, 'MOBILE_MONEY_PAYMENT_VERIFIED', ?, ?)`,
                [
                    admin.id,
                    `Verified MTN payment ${transactionReference} for ${paymentReference}. Created order ${orderNumber} for UGX ${expectedAmount}.`,
                    getRequestIp(req)
                ]
            );

            await connection.commit();

            return res.status(200).json({
                success: true,
                message: "Payment verified and order created successfully.",
                order: {
                    id: orderId,
                    orderNumber,
                    total: expectedAmount,
                    paymentMethod: "Mobile Money",
                    paymentStatus: "paid",
                    orderStatus: "pending"
                }
            });

        } catch (error) {
            if (connection) {
                await connection.rollback();
            }

            console.error("Mobile Money verification error:", error);

            const message = error.message || "";

            const clientError =
                message.includes("Insufficient stock") ||
                message.includes("unavailable") ||
                message.includes("no longer exists") ||
                message.includes("Invalid product") ||
                message.includes("Invalid saved price") ||
                message.includes("saved item totals");

            return responseError(
                res,
                clientError ? 409 : 500,
                clientError
                    ? message
                    : "Unable to verify this payment. No order was created."
            );

        } finally {
            if (connection) connection.release();
        }
    }

    res.setHeader("Allow", "GET, PATCH");

    return responseError(res, 405, "Method not allowed.");
}
