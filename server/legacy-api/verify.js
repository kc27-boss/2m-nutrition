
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

        return res.status(200).json({
            success: true,
            admin: {
                id: admin.id,
                full_name: admin.full_name,
                email: admin.email,
                role: admin.role
            }
        });

    } catch (error) {

        console.error("Admin verification error:", error.message);

        return res.status(401).json({
            success: false,
            message: "Invalid or expired session."
        });

    }

}
