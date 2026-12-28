
import pool from "./db.js";
import jwt from "jsonwebtoken";

export default async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Allow", "GET, PUT");

    // AUTHENTICATE ADMIN
    async function authenticateAdmin() {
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

        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            const [admins] = await pool.execute(
                `SELECT id, status
                 FROM admins
                 WHERE id = ?
                 LIMIT 1`,
                [decoded.id]
            );

            return admins.length > 0 &&
                admins[0].status === "active";

        } catch {
            return false;
        }
    }

    const authenticated = await authenticateAdmin();

    if (!authenticated) {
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
                    p.stock_quantity,
                    COALESCE(i.quantity_available, 0)
                        AS quantity_available,
                    COALESCE(i.reorder_level, 5)
                        AS reorder_level,
                    i.last_updated
                FROM products p
                LEFT JOIN inventory i
                    ON i.product_id = p.id
                ORDER BY p.name ASC
            `);

            const totalProducts = products.length;

            const totalStock = products.reduce(
                (sum, product) =>
                    sum + Number(product.stock_quantity || 0),
                0
            );

            const lowStock = products.filter(
                product =>
                    Number(product.quantity_available) > 0 &&
                    Number(product.quantity_available) <=
                        Number(product.reorder_level)
            ).length;

            const outOfStock = products.filter(
                product =>
                    Number(product.quantity_available) === 0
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

    // UPDATE INVENTORY
    if (req.method === "PUT") {
        let connection;

        try {
            const fields = req.body || {};
            const id = Number(fields.id);

            if (!Number.isSafeInteger(id) || id <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "A valid product ID is required."
                });
            }

            const hasName =
                Object.prototype.hasOwnProperty.call(fields, "name");

            const hasStock =
                Object.prototype.hasOwnProperty.call(
                    fields,
                    "stock_quantity"
                );

            const hasAvailable =
                Object.prototype.hasOwnProperty.call(
                    fields,
                    "quantity_available"
                );

            const hasReorder =
                Object.prototype.hasOwnProperty.call(
                    fields,
                    "reorder_level"
                );

            if (!hasName && !hasStock && !hasAvailable && !hasReorder) {
                return res.status(400).json({
                    success: false,
                    message: "No inventory fields were provided."
                });
            }

            let name;
            let stock;
            let available;
            let reorder;

            if (hasName) {
                name = String(fields.name).trim();

                if (!name || name.length > 200) {
                    return res.status(400).json({
                        success: false,
                        message: "Product name must be between 1 and 200 characters."
                    });
                }
            }

            if (hasStock) {
                stock = Number(fields.stock_quantity);

                if (
                    fields.stock_quantity === "" ||
                    !Number.isSafeInteger(stock) ||
                    stock < 0
                ) {
                    return res.status(400).json({
                        success: false,
                        message: "Stock quantity must be a non-negative whole number."
                    });
                }
            }

            if (hasAvailable) {
                available = Number(fields.quantity_available);

                if (
                    fields.quantity_available === "" ||
                    !Number.isSafeInteger(available) ||
                    available < 0
                ) {
                    return res.status(400).json({
                        success: false,
                        message: "Available quantity must be a non-negative whole number."
                    });
                }
            }

            if (hasReorder) {
                reorder = Number(fields.reorder_level);

                if (
                    fields.reorder_level === "" ||
                    !Number.isSafeInteger(reorder) ||
                    reorder < 0
                ) {
                    return res.status(400).json({
                        success: false,
                        message: "Reorder level must be a non-negative whole number."
                    });
                }
            }

            connection = await pool.getConnection();
            await connection.beginTransaction();

            const [existingProducts] = await connection.execute(
                `SELECT id, name, slug
                 FROM products
                 WHERE id = ?
                 LIMIT 1
                 FOR UPDATE`,
                [id]
            );

            if (!existingProducts.length) {
                await connection.rollback();

                return res.status(404).json({
                    success: false,
                    message: "Product not found."
                });
            }

            const existingProduct = existingProducts[0];

            // UPDATE PRODUCT NAME AND SLUG
            if (hasName) {
                let slug = name
                    .toLowerCase()
                    .normalize("NFD")
                    .replace(/[\u0300-\u036f]/g, "")
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/^-|-$/g, "");

                if (!slug) {
                    await connection.rollback();

                    return res.status(400).json({
                        success: false,
                        message: "Product name must contain letters or numbers."
                    });
                }

                const [slugConflict] = await connection.execute(
                    `SELECT id
                     FROM products
                     WHERE slug = ? AND id <> ?
                     LIMIT 1`,
                    [slug, id]
                );

                if (slugConflict.length) {
                    slug = `${slug}-${id}`;
                }

                await connection.execute(
                    `UPDATE products
                     SET name = ?, slug = ?
                     WHERE id = ?`,
                    [name, slug, id]
                );
            }

            // UPDATE PRODUCT STOCK INDEPENDENTLY
            if (hasStock) {
                await connection.execute(
                    `UPDATE products
                     SET stock_quantity = ?
                     WHERE id = ?`,
                    [stock, id]
                );
            }

            // UPDATE INVENTORY VALUES INDEPENDENTLY
            if (hasAvailable || hasReorder) {
                const [inventoryRows] = await connection.execute(
                    `SELECT quantity_available, reorder_level
                     FROM inventory
                     WHERE product_id = ?
                     LIMIT 1
                     FOR UPDATE`,
                    [id]
                );

                const currentInventory = inventoryRows[0];

                const finalAvailable = hasAvailable
                    ? available
                    : currentInventory
                        ? Number(currentInventory.quantity_available)
                        : 0;

                const finalReorder = hasReorder
                    ? reorder
                    : currentInventory
                        ? Number(currentInventory.reorder_level)
                        : 5;

                await connection.execute(
                    `INSERT INTO inventory
                        (product_id, quantity_available, reorder_level)
                     VALUES (?, ?, ?)
                     ON DUPLICATE KEY UPDATE
                        quantity_available = VALUES(quantity_available),
                        reorder_level = VALUES(reorder_level)`,
                    [id, finalAvailable, finalReorder]
                );
            }

            await connection.commit();

            return res.status(200).json({
                success: true,
                message: "Inventory updated successfully."
            });

        } catch (error) {
            if (connection) {
                await connection.rollback();
            }

            console.error("Inventory update error:", error.message);

            return res.status(500).json({
                success: false,
                message: "Unable to update inventory."
            });

        } finally {
            if (connection) {
                connection.release();
            }
        }
    }

    return res.status(405).json({
        success: false,
        message: "Method not allowed."
    });
}
