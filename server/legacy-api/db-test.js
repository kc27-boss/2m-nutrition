// 2M NUTRITION
// DISABLED PUBLIC DATABASE TEST ENDPOINT

export default async function handler(req, res) {
    return res.status(404).json({
        success: false,
        message: "Endpoint not found."
    });
}