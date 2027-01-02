
// =====================================
// 2M NUTRITION - MAIN WEBSITE SCRIPT
// DATABASE CONNECTED PRODUCT CATALOGUE
// LIVE INVENTORY + CART + PRODUCT SEARCH
// AUTOMATIC STOCK REFRESH
// =====================================

const CART_KEY = "2m-cart";
const CATALOGUE_CACHE_KEY = "2m-catalogue-v3";
const CATALOGUE_CACHE_DURATION = 5 * 60 * 1000;
const STOCK_REFRESH_INTERVAL = 30 * 1000;

let catalogueRefreshInProgress = false;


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


// Use the same stock calculation throughout the website.
function getAvailableStock(product) {
    const quantity = product?.quantity_available;

    if (quantity !== undefined && quantity !== null && quantity !== "") {
        return Math.max(0, Number(quantity) || 0);
    }

    return Math.max(0, Number(product?.stock_quantity) || 0);
}

window.getAvailableStock = getAvailableStock;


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

    const availableStock = getAvailableStock(product);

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

window.getImagePath = getImagePath;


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

    const stock = getAvailableStock(product);

    const stockLabel = stock > 0
        ? `<span class="badge bg-success">In Stock: ${stock} available</span>`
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

function shopProductCard(product) {
    const id = Number(product.id);
    const name = escapeHTML(product.name);
    const image = escapeHTML(getImagePath(product.image));
    const slug = encodeURIComponent(String(product.slug || ""));
    const stock = getAvailableStock(product);
    const numericPrice = Number(product.price);
    const priceLabel = Number.isFinite(numericPrice) && numericPrice > 0
        ? "UGX " + numericPrice.toLocaleString("en-UG")
        : "Contact us";
    const inStock = stock > 0;

    return `
        <article class="premium-product-card">
            <div class="premium-product-image">
                ${inStock
                    ? '<span class="premium-stock-badge"><i class="bi bi-check-circle-fill"></i> In stock</span>'
                    : '<span class="premium-stock-badge is-out"><i class="bi bi-x-circle-fill"></i> Out of stock</span>'}
                <a href="product.html?slug=${slug}" aria-label="View ${name}">
                    <img
                        src="${image}"
                        alt="${name}"
                        loading="lazy"
                        onerror="this.onerror=null;this.src='https://placehold.co/400x400/f3f7f3/777777?text=Image+pending'"
                    >
                </a>
            </div>
            <div class="premium-product-info">
                <p class="premium-product-category">${escapeHTML(product.category_name || "2M Nutrition")}</p>
                <h3><a href="product.html?slug=${slug}">${name}</a></h3>
                <div class="premium-product-bottom">
                    <strong class="premium-product-price">${priceLabel}</strong>
                    <span class="premium-stock-copy">${inStock ? stock + " available" : "Unavailable"}</span>
                </div>
                <div class="premium-product-actions">
                    <button
                        type="button"
                        class="premium-add-button"
                        onclick="addToCart(${id})"
                        ${inStock ? "" : "disabled"}
                    >
                        <i class="bi bi-cart-plus"></i>
                        ${inStock ? "Add to Cart" : "Out of Stock"}
                    </button>
                    <a class="premium-details-button" href="product.html?slug=${slug}" aria-label="View details for ${name}">
                        <i class="bi bi-arrow-right"></i>
                    </a>
                </div>
            </div>
        </article>
    `;
}


// =====================================
// GET CATALOGUE FROM CACHE OR DATABASE
// =====================================

async function getCatalogueProducts(forceRefresh = false) {

    if (
        !forceRefresh &&
        Array.isArray(window.catalogProducts) &&
        window.catalogProducts.length
    ) {
        return window.catalogProducts;
    }

    if (!forceRefresh) {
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
            // Continue to database.
        }
    }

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

    try {
        sessionStorage.setItem(CATALOGUE_CACHE_KEY, JSON.stringify({
            cachedAt: Date.now(),
            products: data.products
        }));
    } catch (error) {
        // Catalogue still works without storage.
    }

    return data.products;
}

window.getCatalogueProducts = getCatalogueProducts;


// =====================================
// LOAD PRODUCTS FROM DATABASE
// =====================================

async function loadCatalogue(forceRefresh = false) {
    const categoryGrid = document.getElementById("categoryProducts");
    const shopGrid = document.getElementById("shopProducts");

    if (!categoryGrid && !shopGrid) {
        updateCartCount();
        return;
    }

    if (catalogueRefreshInProgress) {
        return;
    }

    catalogueRefreshInProgress = true;

    try {
        const loadingHTML = `
            <div class="col-12 text-center py-5">
                <div class="spinner-border text-primary"></div>
                <p class="mt-3">Loading products...</p>
            </div>
        `;

        // Only show the loading screen during the initial load.
        if (!forceRefresh) {
            if (categoryGrid) categoryGrid.innerHTML = loadingHTML;
            if (shopGrid) shopGrid.innerHTML = loadingHTML;
        }

        const products = await getCatalogueProducts(forceRefresh);

        // INDIVIDUAL CATEGORY PAGE
        if (categoryGrid) {
            const categoryId = Number(categoryGrid.dataset.categoryId);

            if (!Number.isInteger(categoryId) || categoryId <= 0) {
                categoryGrid.innerHTML = `
                    <div class="col-12 text-center py-5">
                        <p>Category ID is missing or invalid.</p>
                    </div>
                `;
            } else {
                const categoryProducts = products.filter(product =>
                    Number(product.category_id) === categoryId &&
                    String(product.status || "").toLowerCase() === "active"
                );

                categoryGrid.innerHTML = categoryProducts.length
                    ? categoryProducts.map(product => productCard(product)).join("")
                    : `
                        <div class="col-12 text-center py-5">
                            <p>No active products found in this category.</p>
                        </div>
                    `;
            }
        }

        // MAIN SHOP PAGE
        if (shopGrid) {
            const categoryFilter = document.getElementById("categoryFilter");
            const availabilityFilter = document.getElementById("availabilityFilter");
            const shopSort = document.getElementById("shopSort");
            const shopSearch = document.getElementById("shopSearch");
            const resultsCount = document.getElementById("shopResultsCount");
            const collectionTitle = document.getElementById("shopCollectionTitle");
            const activeProducts = products.filter(product =>
                String(product.status || "").toLowerCase() === "active"
            );

            if (categoryFilter && categoryFilter.options.length === 1) {
                [...new Set(activeProducts.map(product => product.category_name).filter(Boolean))]
                    .sort((a, b) => a.localeCompare(b))
                    .forEach(categoryName => {
                        const option = document.createElement("option");
                        option.value = categoryName;
                        option.textContent = categoryName;
                        categoryFilter.appendChild(option);
                    });
            }

            const selectedCategory = categoryFilter?.value || "";
            const selectedAvailability = availabilityFilter?.value || "";
            const sortMode = shopSort?.value || "featured";
            const searchQuery = shopSearch?.value.trim().toLowerCase() || "";

            let filteredProducts = activeProducts.filter(product => {
                if (selectedCategory && product.category_name !== selectedCategory) {
                    return false;
                }

                const stock = getAvailableStock(product);

                if (selectedAvailability === "in-stock" && stock <= 0) return false;
                if (selectedAvailability === "out-of-stock" && stock > 0) return false;
                if (searchQuery && !String(product.name || "").toLowerCase().includes(searchQuery)) return false;
                return true;
            });

            filteredProducts = [...filteredProducts].sort((a, b) => {
                if (sortMode === "name-asc") return String(a.name).localeCompare(String(b.name));
                if (sortMode === "name-desc") return String(b.name).localeCompare(String(a.name));
                if (sortMode === "price-asc") return Number(a.price || 0) - Number(b.price || 0);
                if (sortMode === "price-desc") return Number(b.price || 0) - Number(a.price || 0);
                return Number(a.id) - Number(b.id);
            });

            if (collectionTitle) {
                collectionTitle.textContent = selectedCategory || (searchQuery ? "Search results" : "All products");
            }

            if (resultsCount) {
                resultsCount.textContent = `${filteredProducts.length} ${filteredProducts.length === 1 ? "product" : "products"} found`;
            }

            document.querySelectorAll(".shop-category-chip").forEach(button => {
                button.classList.toggle("is-active", Boolean(selectedCategory) && button.dataset.category === selectedCategory);
            });

            shopGrid.innerHTML = filteredProducts.length
                ? filteredProducts.map(product => shopProductCard(product)).join("")
                : `
                    <div class="shop-empty-state">
                        <i class="bi bi-search"></i>
                        <h3>No products found</h3>
                        <p>Try another search, category or availability filter.</p>
                        <button type="button" onclick="resetShopFilters()">Clear all filters</button>
                    </div>
                `;
        }

        // Notify search and other catalogue listeners.
        window.dispatchEvent(new CustomEvent("catalogueUpdated", {
            detail: { products }
        }));

        console.log(
            `2M Nutrition: ${products.length} database products loaded.`
        );

    } catch (error) {
        console.error("Catalogue error:", error);

        // Do not remove existing products if a background refresh fails.
        if (forceRefresh) {
            return;
        }

        const errorMessage = `
            <div class="col-12 text-center py-5">
                <p>${escapeHTML(error.message || "Unable to load products. Please refresh the page.")}</p>
                <button class="btn btn-primary" onclick="location.reload()">
                    Try Again
                </button>
            </div>
        `;

        if (categoryGrid) categoryGrid.innerHTML = errorMessage;
        if (shopGrid) shopGrid.innerHTML = errorMessage;

    } finally {
        catalogueRefreshInProgress = false;
    }
}


// =====================================
// AUTOMATIC STOCK REFRESH
// =====================================

function initializeStockRefresh() {

    const categoryGrid = document.getElementById("categoryProducts");
    const shopGrid = document.getElementById("shopProducts");

    // Only run on Shop and category pages.
    if (!categoryGrid && !shopGrid) {
        return;
    }

    console.log("2M Nutrition: Automatic stock refresh enabled.");

    setInterval(function () {

        // Avoid unnecessary requests when the customer changes tabs.
        if (document.hidden) {
            return;
        }

        console.log("2M Nutrition: Checking latest stock...");

        loadCatalogue(true);

    }, STOCK_REFRESH_INTERVAL);
}


// =====================================
// HEADER PRODUCT SEARCH
// =====================================

function initializeProductSearch() {
    const toggle = document.getElementById("searchToggle");
    const panel = document.getElementById("productSearchPanel");
    const input = document.getElementById("productSearchInput");
    const results = document.getElementById("productSearchResults");

    if (!toggle || !panel || !input || !results) {
        return;
    }

    let products = null;
    let loadingProducts = null;

    // Keep search results synchronized with refreshed stock.
    window.addEventListener("catalogueUpdated", function (event) {
        products = event.detail.products;
    });

    toggle.addEventListener("click", async function () {
        const isOpening = panel.classList.contains("d-none");

        panel.classList.toggle("d-none");
        toggle.setAttribute("aria-expanded", String(isOpening));

        if (!isOpening) return;

        input.focus();

        if (products) return;

        results.innerHTML = `
            <p class="search-hint">Loading products...</p>
        `;

        try {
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
                <p class="text-danger">${escapeHTML(error.message)}</p>
            `;

            loadingProducts = null;
        }
    });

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

        results.innerHTML = matches.slice(0, 10).map(product => {
            const price = Number(product.price || 0);

            const priceText = Number.isFinite(price) && price > 0
                ? "UGX " + price.toLocaleString("en-UG")
                : "Contact us for price";

            const stock = getAvailableStock(product);

            const stockText = stock > 0
                ? `${stock} units available`
                : "Out of stock";

            const link = "/pages/product.html?slug=" +
                encodeURIComponent(String(product.slug || ""));

            return `
                <a class="search-result-item" href="${link}">
                    <span class="search-result-details">
                        <strong>${escapeHTML(product.name)}</strong>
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

    input.addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
            panel.classList.add("d-none");
            toggle.setAttribute("aria-expanded", "false");
            input.value = "";
            results.innerHTML = "";
        }
    });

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

function initializeShopFilters() {
    ["categoryFilter", "availabilityFilter", "shopSort"].forEach(id => {
        const control = document.getElementById(id);
        if (!control) return;

        control.addEventListener("change", function () {
            loadCatalogue(false);
        });
    });

    const shopSearch = document.getElementById("shopSearch");
    const clearSearch = document.getElementById("clearShopSearch");

    if (shopSearch) {
        shopSearch.addEventListener("input", function () {
            if (clearSearch) clearSearch.hidden = !shopSearch.value;
            loadCatalogue(false);
        });
    }

    if (clearSearch) {
        clearSearch.addEventListener("click", function () {
            if (!shopSearch) return;
            shopSearch.value = "";
            clearSearch.hidden = true;
            shopSearch.focus();
            loadCatalogue(false);
        });
    }

    document.querySelectorAll(".shop-category-chip").forEach(button => {
        button.addEventListener("click", function () {
            const categoryFilter = document.getElementById("categoryFilter");
            if (!categoryFilter) return;

            const categoryName = button.dataset.category || "";
            categoryFilter.value = categoryName;
            loadCatalogue(false);
            document.getElementById("shopCollection")?.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        });
    });

    const clearCategoryFilter = document.getElementById("clearCategoryFilter");
    if (clearCategoryFilter) {
        clearCategoryFilter.addEventListener("click", resetShopFilters);
    }
}

function resetShopFilters() {
    const categoryFilter = document.getElementById("categoryFilter");
    const availabilityFilter = document.getElementById("availabilityFilter");
    const shopSort = document.getElementById("shopSort");
    const shopSearch = document.getElementById("shopSearch");
    const clearSearch = document.getElementById("clearShopSearch");

    if (categoryFilter) categoryFilter.value = "";
    if (availabilityFilter) availabilityFilter.value = "";
    if (shopSort) shopSort.value = "featured";
    if (shopSearch) shopSearch.value = "";
    if (clearSearch) clearSearch.hidden = true;

    loadCatalogue(false);
}
window.resetShopFilters = resetShopFilters;


// =====================================
// INITIALIZE WEBSITE
// =====================================

document.addEventListener("DOMContentLoaded", function () {
    updateCartCount();
    loadCatalogue();
    initializeProductSearch();
    initializeShopFilters();
    initializeStockRefresh();
});
// =====================================
// PERMANENT CONVEYTHIS NAVIGATION FIX
// =====================================

(function () {
    function moveConveyThisWidget() {
        const translator = document.getElementById("conveythis-wrapper");
        const navSlot = document.getElementById("language-switcher");

        if (!translator || !navSlot) return;

        if (!navSlot.contains(translator)) {
            navSlot.appendChild(translator);
        }

        translator.style.position = "relative";
        translator.style.right = "auto";
        translator.style.bottom = "auto";
        translator.style.left = "auto";
        translator.style.top = "auto";
        translator.style.width = "auto";
        translator.style.zIndex = "1000";
        translator.style.display = "inline-flex";

        const widget = translator.querySelector(".conveythis-widget-main");

        if (widget) {
            widget.style.position = "relative";
            widget.style.margin = "0";
        }

        navSlot.classList.add("conveythis-ready");
    }

    function initializeConveyThisNavigation() {
        moveConveyThisWidget();

        const observer = new MutationObserver(function () {
            moveConveyThisWidget();
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            initializeConveyThisNavigation
        );
    } else {
        initializeConveyThisNavigation();
    }
})();
// 2M PUBLIC ANNOUNCEMENT SETTINGS
document.addEventListener("DOMContentLoaded", async function () {
    try {
        const response = await fetch("/api/public-settings", {
            method: "GET",
            headers: {
                "Accept": "application/json"
            },
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("Unable to load public settings.");
        }

        const result = await response.json();

        if (!result.success || !result.settings) {
            throw new Error("Invalid public settings response.");
        }

        const settings = result.settings;
        const announcementBars = document.querySelectorAll(".announcement-bar");

        announcementBars.forEach(function (bar) {
            if (settings.announcementEnabled !== null) {
                const enabled = String(settings.announcementEnabled) === "1";
                bar.style.display = enabled ? "" : "none";
            }

            if (settings.announcementText !== null) {
                const message = String(settings.announcementText);
                const paragraph = bar.querySelector(".announcement-content p");

                if (paragraph) {
                    const truckIcon = paragraph.querySelector("i");

                    paragraph.replaceChildren();

                    if (truckIcon) {
                        paragraph.appendChild(truckIcon);
                        paragraph.appendChild(document.createTextNode(" "));
                    }

                    paragraph.appendChild(document.createTextNode(message));
                }
            }
        });

        console.log("2M Nutrition announcement settings applied.");
    } catch (error) {
        console.error("Announcement settings error:", error);
    }
});

// 2M STOREFRONT AVAILABILITY CONTROL
document.addEventListener("DOMContentLoaded", async function () {
    try {
        const response = await fetch("/api/public-settings", {
            method: "GET",
            headers: { "Accept": "application/json" },
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("Could not verify storefront availability.");
        }

        const result = await response.json();

        if (!result.success || !result.settings) {
            throw new Error("Invalid storefront settings.");
        }

        const setting = result.settings.storeEnabled;

        // Preserve existing behaviour if the setting has not been configured.
        if (setting === null || String(setting) !== "0") {
            return;
        }

        const path = window.location.pathname.toLowerCase();

        const isStorePage =
            path === "/" ||
            path.endsWith("/index.html") ||
            path.endsWith("/shop.html") ||
            path.endsWith("/product.html") ||
            path.endsWith("/cart.html") ||
            path.endsWith("/checkout.html") ||
            path.includes("/categories/");

        if (!isStorePage) {
            return;
        }

        // Hide shopping navigation and cart controls.
        document.querySelectorAll(
            'a[href*="shop.html"], a[href*="/categories/"], a[href*="cart.html"], a.cart-icon, #searchToggle'
        ).forEach(function (element) {
            const parentItem = element.closest("li.nav-item");

            if (parentItem) {
                parentItem.style.display = "none";
            } else {
                element.style.display = "none";
            }
        });

        // Replace shopping content with a temporary closure notice.
        const main = document.querySelector("main");

        if (main) {
            main.replaceChildren();

            const section = document.createElement("section");
            section.style.cssText =
                "min-height:55vh;display:flex;align-items:center;justify-content:center;text-align:center;padding:70px 20px;background:#f8faf8;";

            const content = document.createElement("div");
            content.style.cssText = "max-width:650px;";

            const icon = document.createElement("div");
            icon.style.cssText = "font-size:48px;color:#27834b;margin-bottom:20px;";
            icon.innerHTML = '<i class="bi bi-shop-window"></i>';

            const heading = document.createElement("h1");
            heading.textContent = "We're temporarily closed.";

            const message = document.createElement("p");
            message.textContent =
                "Our online store is temporarily unavailable while we make improvements. Please check back soon.";

            message.style.cssText =
                "font-size:17px;line-height:1.7;color:#666;margin:18px 0 25px;";

            const contact = document.createElement("a");
            contact.href = "tel:+256779211787";
            contact.textContent = "Contact 2M Nutrition";
            contact.className = "btn btn-success";

            content.append(icon, heading, message, contact);
            section.appendChild(content);
            main.appendChild(section);
        }

        console.log("2M Nutrition storefront is currently closed.");
    } catch (error) {
        console.error("Storefront availability error:", error);
    }
});
