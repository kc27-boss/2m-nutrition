
export default function handler(req, res) {

    if (req.method !== "POST") {
        return res.status(405).json({
            success: false,
            message: "Method not allowed."
        });
    }

    const isHttps =
        req.headers["x-forwarded-proto"] === "https" ||
        process.env.NODE_ENV === "production";

    res.setHeader(
        "Set-Cookie",
        `admin_token=; HttpOnly; ${isHttps ? "Secure;" : ""} SameSite=Strict; Path=/; Max-Age=0`
    );

    return res.status(200).json({
        success: true,
        message: "Logged out successfully."
    });
}
