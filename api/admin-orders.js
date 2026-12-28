
import ordersHandler from "../server/legacy-api/orders.js";

export default function handler(req, res) {
    return ordersHandler(req, res);
}
