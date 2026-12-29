
// =====================================
// 2M NUTRITION - CUSTOMER PRODUCT DETAILS
// LIVE INVENTORY + WORKING ADD TO CART
// =====================================

document.addEventListener("DOMContentLoaded", loadProductDetails);


// =====================================
// STOCK CALCULATION
// =====================================

function getProductStock(product) {
    const quantity = product?.quantity_available;

    if (quantity !== undefined && quantity !== null && quantity !== "") {
        return Math.max(0, Number(quantity) || 0);
    }

    return Math.max(0, Number(product?.stock_quantity) || 0);
}


// =====================================
// LOAD PRODUCT DETAILS
// =====================================

async function loadProductDetails() {
    const container = document.getElementById("productDetail");

    if (!container) return;

    try {
        const params = new URLSearchParams(window.location.search);
        const slug = params.get("slug");

        if (!slug) {
            throw new Error("No product was selected.");
        }

        container.innerHTML = `
            <div class="text-center py-5">
                <div class="spinner-border text-primary"></div>
                <p class="mt-3">Loading product...</p>
            </div>
        `;

        const response = await fetch(
            "/api/catalog?slug=" + encodeURIComponent(slug),
            {
                headers: {
                    Accept: "application/json"
                },
                cache: "no-store"
            }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load product.");
        }

        if (!Array.isArray(data.products) || data.products.length === 0) {
            throw new Error("This product could not be found.");
        }

        const product = data.products[0];

        // Make this product available to the shared cart function.
        window.catalogProducts = [product];

        displayProductDetails(product, container);

    } catch (error) {
        console.error("Product loading error:", error);

        container.innerHTML = `
            <div class="alert alert-warning text-center py-4">
                <h4>Product unavailable</h4>
                <p>${escapeProductHTML(error.message)}</p>
                <a href="shop.html" class="btn btn-primary">
                    Return to Shop
                </a>
            </div>
        `;
    }
}


// =====================================
// ESCAPE PRODUCT TEXT
// =====================================

function escapeProductHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}


// =====================================
// FORMAT PRICE
// =====================================

function formatProductPrice(price) {
    return "UGX " + Number(price || 0).toLocaleString("en-UG");
}


// =====================================
// DISPLAY PRODUCT
// =====================================

function displayProductDetails(product, container) {
    const name = escapeProductHTML(product.name);

    const description = escapeProductHTML(
        product.description || "Quality nutrition products from 2M Nutrition."
    );

    const stock = getProductStock(product);

    const image = typeof getImagePath === "function"
        ? getImagePath(product.image)
        : "../" + String(product.image || "").replace(/^\/+/, "");

    const hasImage = Boolean(product.image);

    const stockHTML = stock > 0
        ? `<span class="badge bg-success">In Stock: ${stock} available</span>`
        : `<span class="badge bg-danger">Out of Stock</span>`;

    container.innerHTML = `
        <div class="row g-5 align-items-start">

            <div class="col-lg-6">
                <div class="product-detail-image text-center">
                    ${
                        hasImage
                            ? `<img
                                src="${escapeProductHTML(image)}"
                                alt="${name}"
                                class="img-fluid rounded"
                                style="max-height:500px; object-fit:contain;"
                                onerror="this.style.display='none';"
                            >`
                            : `<div class="py-5 bg-light rounded">
                                <i class="bi bi-box-seam display-1 text-secondary"></i>
                                <p class="mt-3">Product image unavailable</p>
                            </div>`
                    }
                </div>
            </div>

            <div class="col-lg-6">

                <p class="text-muted mb-2">
                    ${escapeProductHTML(product.category_name || "2M Nutrition")}
                </p>

                <h1 class="fw-bold mb-3">${name}</h1>

                <h3 class="text-primary fw-bold mb-4">
                    ${formatProductPrice(product.price)}
                </h3>

                <div class="mb-4">
                    ${stockHTML}
                </div>

                <div class="product-description mb-4">
                    <h5>Product Description</h5>
                    <p>${description}</p>
                </div>

                <div class="d-flex gap-3 flex-wrap mb-4">

                    <button
                        type="button"
                        id="productAddToCart"
                        class="btn btn-primary btn-lg"
                        ${stock <= 0 ? "disabled" : ""}
                    >
                        <i class="bi bi-cart-plus"></i>
                        ${stock <= 0 ? "Out of Stock" : "Add to Cart"}
                    </button>

                    <a href="shop.html" class="btn btn-outline-secondary btn-lg">
                        Continue Shopping
                    </a>

                </div>

                <div class="border-top pt-3">
                    <p class="mb-2">
                        <i class="bi bi-truck text-primary"></i>
                        Delivery available in Kampala.
                    </p>

                    <p class="mb-0">
                        <i class="bi bi-shield-check text-primary"></i>
                        Shop with 2M Nutrition.
                    </p>
                </div>

            </div>
        </div>
    `;

    const addButton = document.getElementById("productAddToCart");

    if (addButton && stock > 0) {
        addButton.addEventListener("click", function () {
            if (typeof window.addToCart === "function") {
                window.addToCart(product.id);
            } else {
                alert("Cart is currently unavailable. Please refresh the page.");
            }
        });
    }
}
