
// =====================================
// 2M NUTRITION - MAIN WEBSITE SCRIPT
// DATABASE CONNECTED PRODUCT CATALOGUE
// LIVE INVENTORY + CART + PRODUCT SEARCH
// =====================================

const CART_KEY = "2m-cart";
const CATALOGUE_CACHE_KEY = "2m-catalogue-v2";
const CATALOGUE_CACHE_DURATION = 5 * 60 * 1000;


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

    const availableStock = Math.max(
        0,
        Number(product.quantity_available) || 0
    );

    if (availableStock <= 0) {
        alert("Sorry, this product is currently out of stock.");
        return;
    }

    const cart = getCart();

    const existingItem = cart.find(
        item => Number(item.id) === Number(product.id)
    );

    const currentQuantity = existingItem
        ? Number(existingItem.quantity || 0)
        : 0;

    if (currentQuantity >= availableStock) {
        alert(`Only ${availableStock} units are available in stock.`);
        return;
    }

    if (existingItem) {
        existingItem.quantity = currentQuantity + 1;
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

    // Read available quantity from the inventory API
    const stock = Math.max(
        0,
        Number(product.quantity_available) || 0
    );

    const stockLabel = stock > 0
        ? `<span class="badge bg-success">In Stock: ${stock} units</span>`
        : `<span class="badge bg-danger">Out of Stock</span>`;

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

                    <div class="mb-2">
                        ${stockLabel}
                    </div>

                    <p class="product-price">${priceLabel}</p>

                    <div class="d-grid gap-2">

                        <button
                            type="button"
                            class="btn btn-primary"
                            onclick="addToCart(${id})"
                            ${stock <= 0 ? "disabled" : ""}
                        >
                            <i class="bi bi-cart-plus"></i>
                            ${stock <= 0 ? "Out of Stock" : "Add to Cart"}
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
// GET CATALOGUE FROM CACHE OR DATABASE
// =====================================

async function getCatalogueProducts() {

    // Reuse products already loaded on this page
    if (
        Array.isArray(window.catalogProducts) &&
        window.catalogProducts.length
    ) {
        return window.catalogProducts;
    }

    // Check session storage
    try {

        const cachedCatalogue = JSON.parse(
            sessionStorage.getItem(CATALOGUE_CACHE_KEY)
        );

        if (
            cachedCatalogue &&
            Date.now() - Number(cachedCatalogue.cachedAt || 0) < CATALOGUE_CACHE_DURATION &&
            Array.isArray(cachedCatalogue.products)
        ) {

            window.catalogProducts = cachedCatalogue.products;

            return cachedCatalogue.products;
        }

    } catch (error) {
        // Continue to database if cache is unavailable.
    }

    // Fetch products from the live database API
    const response = await fetch("/api/catalog", {
        headers: {
            Accept: "application/json"
        },
        cache: "no-store"
    });

    const responseText = await response.text();

    let data = null;

    try {
        data = responseText ? JSON.parse(responseText) : null;
    } catch (error) {
        throw new Error("The catalogue returned an invalid response.");
    }

    if (!response.ok) {

        const message = data?.message
            ? String(data.message)
            : "Unable to retrieve products.";

        throw new Error(
            response.status === 404
                ? "Catalogue API route not found. Please check the deployment."
                : `${message} (${response.status})`
        );
    }

    if (!data?.success || !Array.isArray(data.products)) {
        throw new Error("Invalid catalogue response.");
    }

    window.catalogProducts = data.products;

    // Save catalogue for five minutes
    try {

        sessionStorage.setItem(CATALOGUE_CACHE_KEY, JSON.stringify({
            cachedAt: Date.now(),
            products: data.products
        }));

    } catch (error) {
        // Catalogue still works if storage is unavailable.
    }

    return data.products;
}


// =====================================
// LOAD PRODUCTS FROM TIDB
// =====================================

async function loadCatalogue() {

    const categoryGrid = document.getElementById("categoryProducts");
    const shopGrid = document.getElementById("shopProducts");

    // No need to render catalogue on unrelated pages
    if (!categoryGrid && !shopGrid) {
        updateCartCount();
        return;
    }

    try {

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

        const products = await getCatalogueProducts();

        // =====================================
        // INDIVIDUAL CATEGORY PAGE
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
// HEADER PRODUCT SEARCH
// =====================================

function initializeProductSearch() {

    const toggle = document.getElementById("searchToggle");
    const panel = document.getElementById("productSearchPanel");
    const input = document.getElementById("productSearchInput");
    const results = document.getElementById("productSearchResults");

    // Only activate when the search HTML exists
    if (!toggle || !panel || !input || !results) {
        return;
    }

    let products = null;
    let loadingProducts = null;

    // Open and close search panel
    toggle.addEventListener("click", async function () {

        const isOpening = panel.classList.contains("d-none");

        panel.classList.toggle("d-none");

        toggle.setAttribute("aria-expanded", String(isOpening));

        if (!isOpening) {
            return;
        }

        input.focus();

        if (products) {
            return;
        }

        results.innerHTML = `
            <p class="search-hint">Loading products...</p>
        `;

        try {

            // Prevent multiple simultaneous catalogue requests
            if (!loadingProducts) {
                loadingProducts = getCatalogueProducts();
            }

            products = await loadingProducts;

            results.innerHTML = `
                <p class="search-hint">Type a product name to search.</p>
            `;

        } catch (error) {

            console.error("Product search error:", error);

            results.innerHTML = `
                <p class="text-danger">
                    ${escapeHTML(error.message)}
                </p>
            `;

            loadingProducts = null;
        }

    });


    // Search as the customer types
    input.addEventListener("input", function () {

        const query = input.value.trim().toLowerCase();

        if (!query) {

            results.innerHTML = `
                <p class="search-hint">Type a product name to search.</p>
            `;

            return;
        }

        if (!products) {

            results.innerHTML = `
                <p class="search-hint">Please wait while products load.</p>
            `;

            return;
        }

        const matches = products.filter(product => {

            if (String(product.status || "").toLowerCase() !== "active") {
                return false;
            }

            const searchableText = [
                product.name,
                product.category_name,
                product.description
            ].join(" ").toLowerCase();

            return searchableText.includes(query);
        });


        if (matches.length === 0) {

            results.innerHTML = `
                <p class="search-hint">No matching products found.</p>
            `;

            return;
        }


        // Show up to 10 matching products
        results.innerHTML = matches.slice(0, 10).map(product => {

            const price = Number(product.price || 0);

            const priceText = Number.isFinite(price) && price > 0
                ? "UGX " + price.toLocaleString("en-UG")
                : "Contact us for price";

            const stock = Math.max(
                0,
                Number(product.quantity_available) || 0
            );

            const stockText = stock > 0
                ? `${stock} units available`
                : "Out of stock";

            const link = "/pages/product.html?slug=" +
                encodeURIComponent(String(product.slug || ""));

            return `
                <a class="search-result-item" href="${link}">

                    <span class="search-result-details">

                        <strong>
                            ${escapeHTML(product.name)}
                        </strong>

                        <small>
                            ${escapeHTML(product.category_name || "")}
                            · ${escapeHTML(stockText)}
                        </small>

                    </span>

                    <span class="search-result-price">
                        ${escapeHTML(priceText)}
                    </span>

                </a>
            `;

        }).join("");

    });


    // Close search when Escape is pressed
    input.addEventListener("keydown", function (event) {

        if (event.key === "Escape") {

            panel.classList.add("d-none");

            toggle.setAttribute("aria-expanded", "false");

            input.value = "";

            results.innerHTML = "";
        }

    });


    // Close search when clicking outside the search area
    document.addEventListener("click", function (event) {

        if (
            !panel.contains(event.target) &&
            !toggle.contains(event.target)
        ) {

            panel.classList.add("d-none");

            toggle.setAttribute("aria-expanded", "false");
        }

    });

}


// =====================================
// INITIALIZE WEBSITE
// =====================================

document.addEventListener("DOMContentLoaded", function () {

    updateCartCount();

    loadCatalogue();

    initializeProductSearch();

});
