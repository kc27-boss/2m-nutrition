export default function handler(req, res) {
    res.setHeader("Allow", "GET");
    return res.status(501).json({
        success: false,
        message: "Customers API is not implemented."
    });
}