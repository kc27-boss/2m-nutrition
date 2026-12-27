(function () {
    "use strict";

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }

    function imagePath(image) {
        if (!image) return "";
        if (/^(?:https?:)?\/\//.test(image) || image.startsWith("data:")) return image;
        return "../" + String(image).replace(/^\/+/, "");
    }

    async function loadProduct() {
        const container = document.getElementById("productDetail");
        if (!container) return;

        const slug = new URLSearchParams(window.location.search).get("slug");
        if (!slug) {
            container.innerHTML = '<div class="alert alert-warning">Product not specified.</div>';
            return;
        }

        try {
            const response = await fetch("/api/catalog?slug=" + encodeURIComponent(slug), {
                headers: { Accept: "application/json" },
                cache: "no-store"
            });
            const data = await response.json();

            if (!response.ok || !data.success || !Array.isArray(data.products) || !data.products.length) {
                throw new Error(data.message || "Product unavailable.");
            }

            const product = data.products[0];
            window.catalogProducts = data.products;
            const price = Number(product.price);
            const priceLabel = Number.isFinite(price) && price > 0
                ? "UGX " + price.toLocaleString("en-UG")
                : "Price to be confirmed";

            container.innerHTML =
                '<div class="row g-5 align-items-start">' +
                    '<div class="col-md-6"><img class="img-fluid rounded" src="' + escapeHTML(imagePath(product.image)) + '" alt="' + escapeHTML(product.name) + '" onerror="this.onerror=null;this.src=\'https://placehold.co/600x600/f3f5f4/777777?text=Image+pending\'"></div>' +
                    '<div class="col-md-6">' +
                        '<p class="text-muted mb-2">' + escapeHTML(product.category_name || "") + '</p>' +
                        '<h1 class="mb-3">' + escapeHTML(product.name) + '</h1>' +
                        '<p class="lead">' + escapeHTML(product.description || "") + '</p>' +
                        '<h2 class="h4 my-4">' + priceLabel + '</h2>' +
                        '<p>' + (Number(product.stock_quantity) > 0 ? "In stock" : "Availability to be confirmed") + '</p>' +
                        '<button type="button" class="btn btn-primary" onclick="addToCart(' + Number(product.id) + ')">Add to Cart</button>' +
                    '</div>' +
                '</div>';
            document.title = product.name + " | 2M Nutrition";
        } catch (error) {
            container.innerHTML = '<div class="alert alert-danger">' + escapeHTML(error.message || "Unable to load product.") + '</div>';
        }
    }

    document.addEventListener("DOMContentLoaded", loadProduct);
})();
