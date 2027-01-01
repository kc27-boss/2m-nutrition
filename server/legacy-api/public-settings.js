import pool from "./db.js";
import { setSecurityHeaders } from "../../lib/security.js";

const PUBLIC_SETTINGS = {
    announcementText: "announcement_text",
    announcementEnabled: "announcement_enabled",
    storeEnabled: "store_enabled",
    registrationEnabled: "registration_enabled"
};

export default async function handler(req, res) {
    setSecurityHeaders(res);
    res.setHeader("Cache-Control", "no-store");

    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({
            success: false,
            message: "Method not allowed."
        });
    }

    try {
        const keys = Object.values(PUBLIC_SETTINGS);
        const placeholders = keys.map(() => "?").join(", ");

        const [rows] = await pool.execute(
            `SELECT setting_key, setting_value
             FROM settings
             WHERE setting_key IN (${placeholders})`,
            keys
        );

        const values = {};

        for (const [field, key] of Object.entries(PUBLIC_SETTINGS)) {
            const row = rows.find(item => item.setting_key === key);

            values[field] = row
                ? row.setting_value
                : null;
        }

        return res.status(200).json({
            success: true,
            settings: values
        });
    } catch (error) {
        console.error("Public settings error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to load storefront settings."
        });
    }
}
