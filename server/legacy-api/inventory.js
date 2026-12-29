
import pool from "./db.js";
import jwt from "jsonwebtoken";

export default async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Allow", "GET, PUT");

    async function authenticateAdmin() {
        const cookies = (req.headers.cookie || "")
            .split(";")
            .reduce((result, cookie) => {
                const [key, ...value] = cookie.trim().split("=");

                if (key) result[key] = value.join("=");

                return result;
            }, {});

        const token = cookies.admin_token;

        if (!token || !process.env.JWT_SECRET) return false;

        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            const [admins] = await pool.execute(
                `SELECT id, status FROM admins WHERE id = ? LIMIT 1`,
                [decoded.id]
            );

            return admins.length > 0 && admins[0].status === "active";
        } catch {
            return false;
        }
    }

    if (!(await authenticateAdmin())) {
        return res.status(401).json({
            success: false,
            message: "Authentication required."
        });
    }

    // GET INVENTORY
    if (req.method === "GET") {
        try {
            const [products] = await pool.query(`
                SELECT
                    p.id,
                    p.name,
                    p.slug,
                    COALESCE(p.stock_quantity, 0) AS stock_quantity,
                    COALESCE(i.reorder_level, 5) AS reorder_level,
                    i.last_updated
                FROM products p
                LEFT JOIN inventory i ON i.product_id = p.id
                ORDER BY p.name ASC
            `);

            const totalProducts = products.length;

            const totalStock = products.reduce(
                (sum, product) => sum + Number(product.stock_quantity || 0),
                0
            );

            const lowStock = products.filter(product => {
                const quantity = Number(product.stock_quantity || 0);
                const reorder = Number(product.reorder_level || 5);

                return quantity > 0 && quantity <= reorder;
            }).length;

            const outOfStock = products.filter(
                product => Number(product.stock_quantity || 0) === 0
            ).length;

            return res.status(200).json({
                success: true,
                count: totalProducts,
                summary: {
                    totalProducts,
                    totalStock,
                    lowStock,
                    outOfStock
                },
                products
            });
        } catch (error) {
            console.error("Inventory load error:", error.message);

            return res.status(500).json({
                success: false,
                message: "Unable to load inventory."
            });
        }
    }

    // UPDATE STOCK
    if (req.method === "PUT") {
        let connection;

        try {
            const id = Number(req.body?.id);
            const stock = Number(req.body?.stock_quantity);

            if (!Number.isSafeInteger(id) || id <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "A valid product ID is required."
                });
            }

            if (
                req.body?.stock_quantity === "" ||
                !Number.isSafeInteger(stock) ||
                stock < 0
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Quantity must be a non-negative whole number."
                });
            }

            connection = await pool.getConnection();
            await connection.beginTransaction();

            const [products] = await connection.execute(
                `SELECT id FROM products WHERE id = ? LIMIT 1 FOR UPDATE`,
                [id]
            );

            if (!products.length) {
                await connection.rollback();

                return res.status(404).json({
                    success: false,
                    message: "Product not found."
                });
            }

            await connection.execute(
                `UPDATE products SET stock_quantity = ? WHERE id = ?`,
                [stock, id]
            );

            const [inventoryRows] = await connection.execute(
                `SELECT reorder_level
                 FROM inventory
                 WHERE product_id = ?
                 LIMIT 1
                 FOR UPDATE`,
                [id]
            );

            const reorderLevel = inventoryRows.length
                ? Number(inventoryRows[0].reorder_level ?? 5)
                : 5;

            await connection.execute(
                `INSERT INTO inventory
                    (product_id, quantity_available, reorder_level)
                 VALUES (?, ?, ?)
                 ON DUPLICATE KEY UPDATE
                    quantity_available = VALUES(quantity_available)`,
                [id, stock, reorderLevel]
            );

            await connection.commit();

            return res.status(200).json({
                success: true,
                message: "Stock quantity updated successfully."
            });
        } catch (error) {
            if (connection) await connection.rollback();

            console.error("Inventory update error:", error.message);

            return res.status(500).json({
                success: false,
                message: "Unable to update stock quantity."
            });
        } finally {
            if (connection) connection.release();
        }
    }

    return res.status(405).json({
        success: false,
        message: "Method not allowed."
    });
}
