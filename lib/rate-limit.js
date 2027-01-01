import { createHash } from "crypto";

export async function checkRateLimit(pool, scope, key, options = {}) {
    const windowMs = options.windowMs ?? 15 * 60 * 1000;
    const maxAttempts = options.maxAttempts ?? 10;

    if (
        !/^[a-z0-9_-]{1,32}$/i.test(scope) ||
        !Number.isFinite(windowMs) ||
        windowMs <= 0 ||
        !Number.isInteger(maxAttempts) ||
        maxAttempts < 1
    ) {
        throw new Error("Invalid rate limiter configuration.");
    }

    const hashedKey = createHash("sha256")
        .update(String(key))
        .digest("hex");

    const windowMicroseconds = Math.floor(windowMs * 1000);

    await pool.execute(
        `INSERT INTO rate_limits
            (scope, rate_key, attempt_count, window_started_at, expires_at)
         VALUES
            (?, ?, 1, NOW(3),
             DATE_ADD(NOW(3), INTERVAL ? MICROSECOND))
         ON DUPLICATE KEY UPDATE
            attempt_count = IF(
                expires_at <= NOW(3),
                1,
                attempt_count + 1
            ),
            window_started_at = IF(
                expires_at <= NOW(3),
                NOW(3),
                window_started_at
            ),
            expires_at = IF(
                expires_at <= NOW(3),
                DATE_ADD(NOW(3), INTERVAL ? MICROSECOND),
                expires_at
            )`,
        [scope, hashedKey, windowMicroseconds, windowMicroseconds]
    );

    const [rows] = await pool.execute(
        `SELECT
            attempt_count,
            GREATEST(
                1,
                CEIL(TIMESTAMPDIFF(
                    MICROSECOND,
                    NOW(3),
                    expires_at
                ) / 1000000)
            ) AS retry_after_seconds
         FROM rate_limits
         WHERE scope = ? AND rate_key = ?
         LIMIT 1`,
        [scope, hashedKey]
    );

    if (!rows.length) {
        throw new Error("Rate limit record could not be read.");
    }

    const count = Number(rows[0].attempt_count);

    return {
        allowed: count <= maxAttempts,
        retryAfterSeconds: count <= maxAttempts
            ? 0
            : Number(rows[0].retry_after_seconds)
    };
}
