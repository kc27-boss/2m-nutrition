// ==========================================
// 2M NUTRITION
// PUBLIC DATABASE TEST ENDPOINT DISABLED
// ==========================================

export default async function handler(req, res) {
    return res.status(404).json({
        success: false,
        message: "Endpoint not found."
    });
}