
import pool from "./db.js";
import { requireAdmin } from "../../lib/admin-auth.js";
import { setSecurityHeaders } from "../../lib/security.js";

const ALLOWED_SETTINGS = {
    storeName: "store_name",
    storeTagline: "store_tagline",
    storeDescription: "store_description",
    storeLogo: "store_logo",
    contactPhone: "contact_phone",
    contactEmail: "contact_email",
    businessAddress: "business_address",
    businessCity: "business_city",
    businessCountry: "business_country",
    whatsappNumber: "whatsapp_number",
    facebookUrl: "facebook_url",
    instagramUrl: "instagram_url",
    tiktokUrl: "tiktok_url",
    storeCurrency: "store_currency",
    minimumOrder: "minimum_order",
    freeDeliveryThreshold: "free_delivery_threshold",
    deliveryFee: "delivery_fee",
    deliveryInformation: "delivery_information",
    announcementText: "announcement_text",
    announcementEnabled: "announcement_enabled",
    storeEnabled: "store_enabled",
    registrationEnabled: "registration_enabled"
};

const MAX_LENGTH = 5000;

function sendError(res, status, message) {
    return res.status(status).json({
        success: false,
        message
    });
}

function normaliseValue(key, value) {
    if (typeof value === "boolean") {
        value = value ? "1" : "0";
    }

    if (value === null || value === undefined) {
        value = "";
    }

    const result = String(value).trim();

    if (result.length > MAX_LENGTH) {
        throw new Error(`Setting "${key}" is too long.`);
    }

    if (
        ["minimumOrder", "freeDeliveryThreshold", "deliveryFee"].includes(key)
    ) {
        if (!/^\d+$/.test(result)) {
            throw new Error(`Enter a valid amount for ${key}.`);
        }
    }

    if (key === "storeCurrency" && !["UGX", "USD"].includes(result)) {
        throw new Error("Select a supported store currency.");
    }

    if (
        ["announcementEnabled", "storeEnabled", "registrationEnabled"].includes(key) &&
        !["0", "1"].includes(result)
    ) {
        throw new Error(`Invalid value for ${key}.`);
    }

    if (
        ["contactEmail"].includes(key) &&
        result &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)
    ) {
        throw new Error("Enter a valid business email address.");
    }

    if (
        ["facebookUrl", "instagramUrl", "tiktokUrl"].includes(key) &&
        result
    ) {
        let validUrl = false;

        try {
            const parsed = new URL(result);
            validUrl = ["http:", "https:"].includes(parsed.protocol);
        } catch {
            validUrl = false;
        }

        if (!validUrl) {
            throw new Error(`Enter a valid URL for ${key}.`);
        }
    }

    return result;
}

export default async function handler(req, res) {
    setSecurityHeaders(res);
    res.setHeader("Cache-Control", "no-store");

    // Website Settings are restricted to Super Admin for now.
    const admin = await requireAdmin(req, res, ["super_admin"]);

    if (!admin) return;

    if (!["GET", "PUT"].includes(req.method)) {
        res.setHeader("Allow", "GET, PUT");
        return sendError(res, 405, "Method not allowed.");
    }

    if (req.method === "GET") {
        try {
            const [rows] = await pool.execute(
                `SELECT setting_key, setting_value
                 FROM settings`
            );

            const settings = {};

            for (const [field, key] of Object.entries(ALLOWED_SETTINGS)) {
                settings[field] = null;
                const row = rows.find(item => item.setting_key === key);

                if (row) {
                    settings[field] = row.setting_value ?? "";
                }
            }

            return res.status(200).json({
                success: true,
                settings
            });
        } catch (error) {
            console.error("Settings load error:", error.message);
            return sendError(res, 500, "Unable to load website settings.");
        }
    }

    const body = req.body || {};
    const submitted = body.settings;

    if (
        !submitted ||
        typeof submitted !== "object" ||
        Array.isArray(submitted)
    ) {
        return sendError(res, 400, "Invalid settings data.");
    }

    const entries = Object.entries(submitted);

    if (!entries.length || entries.length > Object.keys(ALLOWED_SETTINGS).length) {
        return sendError(res, 400, "No valid settings were provided.");
    }

    let prepared;

    try {
        prepared = entries.map(([field, value]) => {
            const settingKey = ALLOWED_SETTINGS[field];

            if (!settingKey) {
                throw new Error(`Unsupported setting: ${field}`);
            }

            return {
                field,
                key: settingKey,
                value: normaliseValue(field, value)
            };
        });
    } catch (error) {
        return sendError(res, 400, error.message);
    }

    let connection;

    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();

        for (const setting of prepared) {
            await connection.execute(
                `INSERT INTO settings
                    (setting_key, setting_value, description)
                 VALUES (?, ?, ?)
                 ON DUPLICATE KEY UPDATE
                    setting_value = VALUES(setting_value),
                    description = VALUES(description)`,
                [
                    setting.key,
                    setting.value,
                    `Website setting: ${setting.field}`
                ]
            );
        }

        await connection.execute(
            `INSERT INTO activity_logs
                (admin_id, action, description, ip_address)
             VALUES (?, ?, ?, ?)`,
            [
                admin.id,
                "WEBSITE_SETTINGS_UPDATED",
                `Updated website settings: ${prepared.map(item => item.field).join(", ")}.`,
                req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
                    req.socket?.remoteAddress ||
                    null
            ]
        );

        await connection.commit();

        return res.status(200).json({
            success: true,
            message: "Website settings saved successfully."
        });
    } catch (error) {
        if (connection) {
            await connection.rollback();
        }

        console.error("Settings save error:", error.message);
        return sendError(res, 500, "Unable to save website settings.");
    } finally {
        if (connection) {
            connection.release();
        }
    }
}

