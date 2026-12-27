import db from "../lib/db.js";

export default async function handler(req, res) {
    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({
            success: false,
            message: "Method not allowed"
        });
    }

    try {
        const slug = typeof req.query?.slug === "string"
            ? req.query.slug.trim()
            : "";

        const [products] = slug
            ? await db.execute(`
            SELECT
                p.id,
                p.category_id,
                p.name,
                p.slug,
                p.description,
                p.price,
                p.image,
                p.stock_quantity,
                p.status,
                c.name AS category_name
            FROM products p
            LEFT JOIN categories c
                ON p.category_id = c.id
            WHERE p.status = 'active' AND p.slug = ?
            ORDER BY p.id ASC
        `, [slug])
            : await db.query(`
            SELECT
                p.id,
                p.category_id,
                p.name,
                p.slug,
                p.description,
                p.price,
                p.image,
                p.stock_quantity,
                p.status,
                c.name AS category_name
            FROM products p
            LEFT JOIN categories c
                ON p.category_id = c.id
            WHERE p.status = 'active'
            ORDER BY p.id ASC
        `);

        return res.status(200).json({
            success: true,
            count: products.length,
            products
        });
    } catch (error) {
        console.error("Catalog API error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load products."
        });
    }
}
