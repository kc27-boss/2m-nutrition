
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
             WHERE payment_status = 'paid'
               AND order_status <> 'cancelled'
               AND archived_at IS NULL`
        );

        const [metrics] = await pool.query(
            `SELECT
                COALESCE(SUM(CASE WHEN payment_status = 'paid' AND order_status <> 'cancelled' THEN total ELSE 0 END), 0) AS revenue_collected,
                COALESCE(SUM(CASE WHEN payment_status = 'pending' AND order_status <> 'cancelled' THEN total ELSE 0 END), 0) AS outstanding_payments,
                COALESCE(SUM(CASE WHEN order_status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_orders,
                COALESCE(SUM(CASE WHEN order_status = 'delivered' THEN 1 ELSE 0 END), 0) AS completed_orders
             FROM orders
             WHERE archived_at IS NULL`
        );

        const [inventory] = await pool.query(
            `SELECT
                COUNT(*) AS low_stock_products
             FROM inventory i
             JOIN products p ON p.id = i.product_id
             WHERE i.quantity_available >= 0
               AND i.quantity_available <= i.reorder_level
               AND p.status = 'active'`
        );

        return res.status(200).json({
            success: true,
            statistics: {
                products: Number(products[0].total),
                orders: Number(orders[0].total),
                customers: Number(customers[0].total),
                revenue: Number(revenue[0].total),
                revenueCollected: Number(metrics[0].revenue_collected),
                outstandingPayments: Number(metrics[0].outstanding_payments),
                pendingOrders: Number(metrics[0].pending_orders),
                completedOrders: Number(metrics[0].completed_orders),
                lowStockProducts: Number(inventory[0].low_stock_products)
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
