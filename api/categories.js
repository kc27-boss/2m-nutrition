import db from "./db.js";

export default async function handler(req, res) {
    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({
            success: false,
            message: "Method not allowed."
        });
    }

    try {
        const [categories] = await db.query(
            "SELECT id, name, slug FROM categories ORDER BY name ASC"
        );

        return res.status(200).json({
            success: true,
            count: categories.length,
            categories
        });
    } catch (error) {
        console.error("Categories API error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load categories."
        });
    }
}