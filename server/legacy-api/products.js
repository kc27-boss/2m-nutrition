export default function handler(req, res) {
    res.setHeader("Allow", "GET");
    return res.status(501).json({
        success: false,
        message: "Products API is not implemented."
    });
}