
import pool from "../lib/db.js";
import { createHash, randomBytes } from "crypto";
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

    const ip = getRequestIp(req);
    let connection;

    try {
        // STOREFRONT_CLOSED_CHECK
        const [storeRows] = await pool.execute(
            `SELECT setting_value
             FROM settings
             WHERE setting_key = 'store_enabled'
             LIMIT 1`
        );

        const storeEnabled = storeRows.length === 0 ||
            String(storeRows[0].setting_value) !== "0";

        if (!storeEnabled) {
            return res.status(503).json({
                success: false,
                message: "Our online store is temporarily closed. Please check back soon."
            });
        }
        const checkoutLimit = await checkRateLimit(
            pool,
            "checkout",
            ip,
            {
                windowMs: 15 * 60 * 1000,
                maxAttempts: 20
            }
        );

        if (!checkoutLimit.allowed) {
            res.setHeader("Retry-After", String(checkoutLimit.retryAfterSeconds));
            return res.status(429).json({
                success: false,
                message: "Too many checkout attempts. Please try again later."
            });
        }

        const {
            firstName,
            lastName,
            email,
            phone,
            address,
            city,
            country,
            orderNotes,
            paymentMethod,
            items
        } = req.body || {};

        // CUSTOMER DETAILS
        const customer = {
            firstName: String(firstName || "").trim(),
            lastName: String(lastName || "").trim(),
            email: String(email || "").trim().toLowerCase(),
            phone: String(phone || "").trim(),
            address: String(address || "").trim(),
            city: String(city || "").trim(),
            country: String(country || "Uganda").trim()
        };

        if (
            !customer.firstName ||
            !customer.lastName ||
            !customer.email ||
            !customer.phone ||
            !customer.address ||
            !customer.city
        ) {
            return res.status(400).json({
                success: false,
                message: "Please complete all required customer and delivery details."
            });
        }

        if (
            customer.firstName.length > 100 ||
            customer.lastName.length > 100 ||
            customer.email.length > 190 ||
            customer.phone.length > 30 ||
            customer.address.length > 500 ||
            customer.city.length > 100 ||
            customer.country.length > 100 ||
            String(orderNotes || "").trim().length > 1000
        ) {
            return res.status(400).json({
                success: false,
                message: "One or more delivery details are too long."
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email address."
            });
        }

        const allowedPayments = [
            "Cash on Delivery",
            "Mobile Money",
            "Bank Transfer"
        ];

        if (!allowedPayments.includes(paymentMethod)) {
            return res.status(400).json({
                success: false,
                message: "Please select a valid payment method."
            });
        }

        if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
            return res.status(400).json({
                success: false,
                message: "Your cart is empty or contains too many items."
            });
        }

        // VALIDATE AND COMBINE PRODUCT QUANTITIES
        const quantities = new Map();

        for (const item of items) {
            const id = Number(item.id);
            const quantity = Number(item.quantity);

            if (
                !Number.isSafeInteger(id) ||
                id <= 0 ||
                !Number.isSafeInteger(quantity) ||
                quantity <= 0 ||
                quantity > 99
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Your cart contains an invalid product or quantity."
                });
            }

            quantities.set(
                id,
                (quantities.get(id) || 0) + quantity
            );

            if (quantities.get(id) > 99) {
                return res.status(400).json({
                    success: false,
                    message: "A product quantity cannot exceed 99."
                });
            }
        }

        const productIds = [...quantities.keys()].sort((a, b) => a - b);

        connection = await pool.getConnection();
        await connection.beginTransaction();

        const idempotencyKey = String(req.headers["idempotency-key"] || "").trim();
        let orderNumber;

        if (idempotencyKey && idempotencyKey.length <= 128) {
            const keyHash = createHash("sha256")
                .update(idempotencyKey)
                .digest("hex")
                .slice(0, 24)
                .toUpperCase();
            orderNumber = `2MN-I-${keyHash}`;

            const [existingOrders] = await connection.execute(
                `SELECT id, order_number, subtotal, delivery_fee, total,
                        payment_method, payment_status, order_status
                 FROM orders
                 WHERE order_number = ?
                 LIMIT 1`,
                [orderNumber]
            );

            if (existingOrders.length) {
                await connection.commit();

                return res.status(200).json({
                    success: true,
                    message: "This order was already placed successfully.",
                    order: {
                        id: existingOrders[0].id,
                        orderNumber: existingOrders[0].order_number,
                        subtotal: Number(existingOrders[0].subtotal),
                        deliveryFee: Number(existingOrders[0].delivery_fee),
                        total: Number(existingOrders[0].total),
                        paymentMethod: existingOrders[0].payment_method,
                        paymentStatus: existingOrders[0].payment_status,
                        orderStatus: existingOrders[0].order_status
                    }
                });
            }
        }

        const placeholders = productIds.map(() => "?").join(",");

        // LOCK PRODUCTS
        const [products] = await connection.execute(
            `SELECT id, name, price, status
             FROM products
             WHERE id IN (${placeholders})
             ORDER BY id
             FOR UPDATE`,
            productIds
        );

        if (products.length !== productIds.length) {
            throw new Error("One or more products could not be found.");
        }

        // LOCK INVENTORY RECORDS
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

        // VALIDATE STOCK AND CALCULATE TOTAL
        let subtotal = 0;

        const orderItems = products.map(product => {
            const productId = Number(product.id);
            const quantity = quantities.get(productId);
            const availableStock = inventoryMap.get(productId);

            if (product.status !== "active") {
                throw new Error(
                    `${product.name} is currently unavailable.`
                );
            }

            if (availableStock === undefined) {
                throw new Error(
                    `Inventory record missing for ${product.name}. Please contact our team.`
                );
            }

            if (availableStock < quantity) {
                throw new Error(
                    `Insufficient stock for ${product.name}. Available quantity: ${availableStock}.`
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
                productId,
                name: product.name,
                quantity,
                unitPrice,
                subtotal: itemSubtotal,
                newStock: availableStock - quantity
            };
        });

        subtotal = Math.round(subtotal * 100) / 100;

        // FIND OR CREATE CUSTOMER
        const [existingCustomers] = await connection.execute(
            `SELECT id
             FROM customers
             WHERE email = ?
             LIMIT 1
             FOR UPDATE`,
            [customer.email]
        );

        let customerId;

        if (existingCustomers.length > 0) {
            customerId = existingCustomers[0].id;

            await connection.execute(
                `UPDATE customers
                 SET first_name = ?,
                     last_name = ?,
                     phone = ?,
                     address = ?,
                     city = ?,
                     country = ?
                 WHERE id = ?`,
                [
                    customer.firstName,
                    customer.lastName,
                    customer.phone,
                    customer.address,
                    customer.city,
                    customer.country,
                    customerId
                ]
            );
        } else {
            const [customerResult] = await connection.execute(
                `INSERT INTO customers
                 (first_name, last_name, email, phone, address, city, country)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [
                    customer.firstName,
                    customer.lastName,
                    customer.email,
                    customer.phone,
                    customer.address,
                    customer.city,
                    customer.country
                ]
            );

            customerId = customerResult.insertId;
        }

        // GENERATE ORDER NUMBER
        orderNumber ||=
            "2MN-" +
            Date.now() +
            "-" +
            randomBytes(3).toString("hex").toUpperCase();

        const deliveryFee = 0;
        const total = subtotal;

        const notes = [
            String(orderNotes || "").trim(),
            "Delivery fee: To be confirmed by 2M Nutrition."
        ].filter(Boolean).join("\n");

        const deliveryAddress = [
            customer.address,
            customer.city,
            customer.country
        ].join(", ");

        // CREATE ORDER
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
             VALUES (?, ?, ?, ?, ?, ?, 'pending', 'pending', ?, ?)`,
            [
                orderNumber,
                customerId,
                subtotal,
                deliveryFee,
                total,
                paymentMethod,
                deliveryAddress,
                notes
            ]
        );

        const orderId = orderResult.insertId;

        // CREATE PENDING PAYMENT RECORD
        // Payment is not considered successful until verified.
        const paymentReference = `2MP-${orderNumber}`;

        await connection.execute(
            `INSERT INTO payments
             (
                 order_id,
                 payment_reference,
                 payment_method,
                 amount,
                 currency,
                 payment_status
             )
             VALUES (?, ?, ?, ?, 'UGX', 'pending')`,
            [
                orderId,
                paymentReference,
                paymentMethod,
                total
            ]
        );

        // SAVE ORDER ITEMS AND DEDUCT INVENTORY
        for (const item of orderItems) {

            // SAVE ORDER ITEM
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

            // DEDUCT FROM INVENTORY TABLE
            const [inventoryUpdate] = await connection.execute(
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

            if (inventoryUpdate.affectedRows !== 1) {
                throw new Error(
                    `Could not update inventory for ${item.name}. Please try again.`
                );
            }

            // SYNCHRONIZE PRODUCTS TABLE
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
                    `Could not synchronize product stock for ${item.name}.`
                );
            }
        }

        // SAVE EVERYTHING
        await connection.commit();

        return res.status(201).json({
            success: true,
            message: "Your order has been placed successfully.",
            order: {
                id: orderId,
                orderNumber,
                subtotal,
                deliveryFee,
                total,
                paymentMethod,
                paymentStatus: "pending",
                orderStatus: "pending"
            }
        });

    } catch (error) {

        if (connection) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error("Order rollback error:", rollbackError);
            }
        }

        console.error("Order API error:", error);

        const message = error.message || "Unable to place your order.";

        const clientError =
            message.includes("could not be found") ||
            message.includes("unavailable") ||
            message.includes("Insufficient stock") ||
            message.includes("Invalid price") ||
            message.includes("Inventory record missing") ||
            message.includes("Could not update inventory") ||
            message.includes("Could not synchronize product stock");

        return res.status(clientError ? 400 : 500).json({
            success: false,
            message: clientError
                ? message
                : "We could not process your order. Please try again or contact our team."
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
}

