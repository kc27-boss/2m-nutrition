
import handler from "../server/legacy-api/payment-attempts.js";

export default function apiHandler(req, res) {
    return handler(req, res);
}
