export function setSecurityHeaders(res) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    res.setHeader("Cache-Control", "no-store");
}

export function getRequestIp(req) {
    const forwarded = req.headers["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.trim()) {
        return forwarded.split(",")[0].trim().slice(0, 45);
    }

    return String(req.socket?.remoteAddress || "").slice(0, 45);
}

export function getCookie(req, name) {
    const cookies = String(req.headers.cookie || "");
    const match = cookies.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));

    if (!match) return null;

    try {
        return decodeURIComponent(match[1]);
    } catch {
        return null;
    }
}

export function isHttpsRequest(req) {
    return (
        req.headers["x-forwarded-proto"] === "https" ||
        process.env.NODE_ENV === "production"
    );
}

export function createRateLimiter(options = {}) {
    const windowMs = options.windowMs || 15 * 60 * 1000;
    const maxAttempts = options.maxAttempts || 10;
    const attempts = new Map();

    return function isAllowed(key) {
        const now = Date.now();
        const record = attempts.get(key);

        if (!record || record.resetAt <= now) {
            attempts.set(key, { count: 1, resetAt: now + windowMs });
            return { allowed: true, retryAfterSeconds: 0 };
        }

        if (record.count >= maxAttempts) {
            return {
                allowed: false,
                retryAfterSeconds: Math.max(
                    1,
                    Math.ceil((record.resetAt - now) / 1000)
                )
            };
        }

        record.count += 1;
        return { allowed: true, retryAfterSeconds: 0 };
    };
}
