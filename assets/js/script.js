
// =====================================
// 2M NUTRITION - MAIN WEBSITE SCRIPT
// DATABASE CONNECTED PRODUCT CATALOGUE
// =====================================

const CART_KEY = "2m-cart";


// =====================================
// HELPER FUNCTIONS
// =====================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}


function getCart() {
    try {
        const cart = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
        return Array.isArray(cart) ? cart : [];
    } catch (error) {
        return [];
    }
}


function saveCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    updateCartCount();
}


// =====================================
// CART COUNTER
// =====================================

function updateCartCount() {

    const cart = getCart();

    const totalItems = cart.reduce(
        (total, item) => total + Number(item.quantity || 0),
        0
    );

    document.querySelectorAll(".cart-count").forEach(element => {
        element.textContent = totalItems;
        element.style.display = totalItems > 0 ? "inline-flex" : "none";
    });
}


// =====================================
// ADD PRODUCT TO CART
// =====================================

function addToCart(productId) {

    const product = window.catalogProducts?.find(
        item => Number(item.id) === Number(productId)
    );

    if (!product) {
        alert("Product could not be found. Please refresh the page.");
        return;
    }

    const cart = getCart();

    const existingItem = cart.find(
        item => Number(item.id) === Number(product.id)
    );

    if (existingItem) {
        existingItem.quantity = Number(existingItem.quantity || 0) + 1;
    } else {
        cart.push({
            id: Number(product.id),
            name: product.name,
            slug: product.slug,
            image: product.image,
            price: Number(product.price || 0),
            quantity: 1
        });
    }

    saveCart(cart);

    alert(product.name + " added to your cart!");
}


// Make the function available to product buttons
window.addToCart = addToCart;


// =====================================
// PRODUCT IMAGE PATH
// =====================================

function getImagePath(image) {

    if (!image) {
        return "";
    }

    const currentPath = window.location.pathname;

    let prefix = "";

    if (currentPath.includes("/pages/categories/")) {
        prefix = "../../";
    } else if (currentPath.includes("/pages/")) {
        prefix = "../";
    }

    return prefix + image.replace(/^\/+/, "");
}


// =====================================
// PRODUCT CARD
// =====================================

function productCard(product) {

    const id = Number(product.id);

    const name = escapeHTML(product.name);
    const description = escapeHTML(product.description);
    const image = escapeHTML(getImagePath(product.image));
    const slug = encodeURIComponent(String(product.slug || ""));

    const currentPath = window.location.pathname.replace(/\\/g, "/");

    const productPage = currentPath.includes("/pages/categories/")
        ? "../../pages/product.html"
        : currentPath.includes("/pages/")
            ? "product.html"
            : "pages/product.html";

    const numericPrice = Number(product.price);

    const priceLabel = Number.isFinite(numericPrice) && numericPrice > 0
        ? "UGX " + numericPrice.toLocaleString("en-UG")
        : "";

    const message = encodeURIComponent(
        `Hello 2M Nutrition, I would like to know the price and availability of ${product.name}.`
    );

    const whatsappLink =
        `https://wa.me/256779211787?text=${message}`;

    return `
        <div class="col-6 col-md-4 col-lg-3">

            <div class="product-card">

                <div class="product-image">

                    <a href="${productPage}?slug=${slug}">
                        <img
                            src="${image}"
                            alt="${name}"
                            loading="lazy"
                            onerror="this.onerror=null;this.src='https://placehold.co/400x400/f3f5f4/777777?text=Image+pending'"
                        >
                    </a>

                </div>

                <div class="product-info">

                    <h3>
                        <a href="${productPage}?slug=${slug}" class="text-decoration-none text-reset">
                            ${name}
                        </a>
                    </h3>

                    <p class="product-description">
                        ${description}
                    </p>

                    <p class="product-price">${priceLabel}</p>

                    <div class="d-grid gap-2">

                        <button
                            type="button"
                            class="btn btn-primary"
                            onclick="addToCart(${id})"
                        >
                            <i class="bi bi-cart-plus"></i>
                            Add to Cart
                        </button>

                        <a
                            href="${whatsappLink}"
                            class="btn btn-success"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <i class="bi bi-whatsapp"></i>
                            chat with us!
                        </a>

                    </div>

                </div>

            </div>

        </div>
    `;
}


// =====================================
// LOAD PRODUCTS FROM TIDB
// =====================================

async function loadCatalogue() {

    const categoryGrid = document.getElementById("categoryProducts");
    const shopGrid = document.getElementById("shopProducts");

    // No need to fetch products on unrelated pages
    if (!categoryGrid && !shopGrid) {
        updateCartCount();
        return;
    }

    try {

        const cacheKey = "2m-catalogue";
        const cacheDuration = 5 * 60 * 1000;

        let data = null;
        let cachedCatalogue = null;

        try {
            cachedCatalogue = JSON.parse(sessionStorage.getItem(cacheKey));
        } catch (error) {
            cachedCatalogue = null;
        }

        if (
            cachedCatalogue &&
            Date.now() - Number(cachedCatalogue.cachedAt || 0) < cacheDuration &&
            Array.isArray(cachedCatalogue.products)
        ) {

            data = {
                success: true,
                products: cachedCatalogue.products
            };

        } else {

            if (categoryGrid) {
                categoryGrid.innerHTML = `
                    <div class="col-12 text-center py-5">
                        <div class="spinner-border text-primary"></div>
                        <p class="mt-3">Loading products...</p>
                    </div>
                `;
            }

            if (shopGrid) {
                shopGrid.innerHTML = `
                    <div class="col-12 text-center py-5">
                        <div class="spinner-border text-primary"></div>
                        <p class="mt-3">Loading products...</p>
                    </div>
                `;
            }

            const response = await fetch("/api/catalog", {
                headers: {
                    Accept: "application/json"
                },
                cache: "no-store"
            });

            const responseText = await response.text();

            try {
                data = responseText ? JSON.parse(responseText) : null;
            } catch (error) {
                data = null;
            }

            if (!response.ok) {

                const apiMessage = data?.message
                    ? String(data.message)
                    : "Unable to retrieve products.";

                throw new Error(
                    response.status === 404
                        ? "Catalogue API route not found. Please ensure the latest deployment includes the /api/catalog serverless function."
                        : `${apiMessage} (${response.status})`
                );
            }

            if (data?.success && Array.isArray(data.products)) {

                try {
                    sessionStorage.setItem(cacheKey, JSON.stringify({
                        cachedAt: Date.now(),
                        products: data.products
                    }));
                } catch (error) {
                    // Catalogue loading still works when browser storage is unavailable.
                }
            }
        }

        if (!data?.success || !Array.isArray(data.products)) {
            throw new Error("Invalid catalogue response.");
        }

        const products = data.products;

        // Make products available to the cart
        window.catalogProducts = products;


        // =====================================
        // INDIVIDUAL CATEGORY PAGE
        // FILTER USING DATABASE CATEGORY ID
        // =====================================

        if (categoryGrid) {

            const categoryId = Number(categoryGrid.dataset.categoryId);

            if (!Number.isInteger(categoryId) || categoryId <= 0) {

                categoryGrid.innerHTML = `
                    <div class="col-12 text-center py-5">
                        <p>Category ID is missing or invalid.</p>
                    </div>
                `;

            } else {

                const categoryProducts = products.filter(product => {

                    return (
                        Number(product.category_id) === categoryId &&
                        String(product.status || "").toLowerCase() === "active"
                    );

                });

                if (categoryProducts.length === 0) {

                    categoryGrid.innerHTML = `
                        <div class="col-12 text-center py-5">
                            <p>No active products found in this category.</p>
                        </div>
                    `;

                } else {

                    categoryGrid.innerHTML = categoryProducts
                        .map(product => productCard(product))
                        .join("");

                }
            }
        }


        // =====================================
        // MAIN SHOP PAGE
        // =====================================

        if (shopGrid) {

            const categories = {};

            products.forEach(product => {

                if (String(product.status || "").toLowerCase() !== "active") {
                    return;
                }

                const categoryName =
                    product.category_name || "Other Products";

                if (!categories[categoryName]) {
                    categories[categoryName] = [];
                }

                categories[categoryName].push(product);

            });

            shopGrid.innerHTML = Object.entries(categories)
                .map(([categoryName, categoryProducts]) => {

                    return `
                        <section class="shop-category mb-5">

                            <div class="section-heading">

                                <h2>${escapeHTML(categoryName)}</h2>

                                <span></span>

                            </div>

                            <div class="row g-3">

                                ${categoryProducts
                                    .map(product => productCard(product))
                                    .join("")}

                            </div>

                        </section>
                    `;

                })
                .join("");

        }

        console.log(
            `2M Nutrition: ${products.length} database products loaded.`
        );

    } catch (error) {

        console.error("Catalogue error:", error);

        const errorMessage = `
            <div class="col-12 text-center py-5">
                <p>${escapeHTML(error.message || "Unable to load products. Please refresh the page.")}</p>
                <button class="btn btn-primary" onclick="location.reload()">
                    Try Again
                </button>
            </div>
        `;

        if (categoryGrid) {
            categoryGrid.innerHTML = errorMessage;
        }

        if (shopGrid) {
            shopGrid.innerHTML = errorMessage;
        }

    }

}


// =====================================
// INITIALIZE WEBSITE
// =====================================

document.addEventListener("DOMContentLoaded", function () {

    updateCartCount();

    loadCatalogue();

});
