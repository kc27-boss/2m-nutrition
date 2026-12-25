
document.addEventListener("DOMContentLoaded", function () {

    // =====================================
    // PAGE PATHS
    // =====================================

    const currentPath = window.location.pathname.replace(/\\/g, "/");
    const inCategories = currentPath.includes("/pages/categories/");
    const inPages = currentPath.includes("/pages/");
    const prefix = inCategories ? "../../" : (inPages ? "../" : "");
    const categoryPrefix = inCategories ? "./" : (inPages ? "categories/" : "pages/categories/");
    const shopLink = inCategories ? "../shop.html" : (inPages ? "shop.html" : "pages/shop.html");
    const aboutLink = inCategories ? "../about.html" : (inPages ? "about.html" : "pages/about.html");
    const contactLink = inCategories ? "../contact.html" : (inPages ? "contact.html" : "pages/contact.html");


    // =====================================
    // SHARED FOOTER
    // =====================================

    const footer = document.createElement("footer");
    footer.className = "main-footer";
    footer.id = "contact";

    footer.innerHTML = `
        <div class="container">
            <div class="row g-4">
                <div class="col-lg-3">
                    <a class="navbar-brand footer-logo" href="${prefix}index.html">
                        <span class="logo-number">2M</span>
                        <span class="logo-text">Nutritional <strong>Supplements</strong></span>
                    </a>
                </div>

                <div class="col-6 col-lg-2">
                    <h5>Quick Links</h5>
                    <ul>
                        <li><a href="${prefix}index.html">Home</a></li>
                        <li><a href="${shopLink}">Shop</a></li>
                        <li><a href="${aboutLink}">About</a></li>
                        <li><a href="${contactLink}">Contact</a></li>
                    </ul>
                </div>

                <div class="col-6 col-lg-4">
                    <h5>Shop by Category</h5>
                    <ul>
                        <li><a href="${categoryPrefix}weight-management.html">Weight Management</a></li>
                        <li><a href="${categoryPrefix}kids-health.html">Kids Health</a></li>
                        <li><a href="${categoryPrefix}womens-health.html">Women's Health</a></li>
                        <li><a href="${categoryPrefix}mens-health.html">Men's Health</a></li>
                        <li><a href="${categoryPrefix}body-building.html">Body Building Supplements</a></li>
                        <li><a href="${categoryPrefix}personal-care.html">Personal Care</a></li>
                        <li><a href="${categoryPrefix}detox-wellness.html">Detox &amp; Wellness</a></li>
                        <li><a href="${categoryPrefix}organic-beverages.html">Organic Beverages</a></li>
                    </ul>
                </div>

                <div class="col-lg-3">
                    <h5>Get In Touch</h5>
                    <p><i class="bi bi-telephone"></i> +256 779 211 787</p>
                    <p><i class="bi bi-geo-alt"></i> Mabilizi Complex G43, Kampala</p>
                    <p><i class="bi bi-whatsapp"></i> Chat on WhatsApp</p>
                </div>
            </div>
        </div>

        <div class="footer-bottom">
            <div class="container">
                <p>
                    © 2026 2M Nutrition. All rights reserved.
                    <span>Healthier You. A Stronger Tomorrow.</span>
                </p>
            </div>
        </div>
    `;

    document.querySelectorAll("footer").forEach(existingFooter => {
        existingFooter.replaceWith(footer.cloneNode(true));
    });

    if (!document.querySelector("footer")) {
        document.body.appendChild(footer);
    }


    // =====================================
    // CONVEYTHIS LANGUAGE SWITCHER
    // =====================================

    const languageSwitcher = document.getElementById("language-switcher");

    if (languageSwitcher) {

        languageSwitcher.setAttribute("role", "button");
        languageSwitcher.setAttribute("aria-label", "Change language");

        const moveConveyThisWidget = () => {

            if (languageSwitcher.querySelector('[id*="conveythis"], [class*="conveythis"]')) {
                return;
            }

            const candidates = document.querySelectorAll(
                '[id*="conveythis"], [class*="conveythis"]'
            );

            for (const candidate of candidates) {

                if (languageSwitcher.contains(candidate)) continue;

                let topLevelElement = candidate;

                while (
                    topLevelElement.parentElement &&
                    topLevelElement.parentElement !== document.body
                ) {
                    topLevelElement = topLevelElement.parentElement;
                }

                if (topLevelElement !== document.body) {
                    languageSwitcher.appendChild(topLevelElement);
                    return;
                }
            }
        };

        moveConveyThisWidget();

        const conveyThisObserver = new MutationObserver(moveConveyThisWidget);

        conveyThisObserver.observe(document.body, {
            childList: true,
            subtree: true
        });
    }


    // =====================================
    // SHOPPING CART SYSTEM
    // =====================================

    const CART_KEY = "2m-cart";


    // READ CART

    function readCart() {

        try {

            const cart = JSON.parse(localStorage.getItem(CART_KEY));

            return Array.isArray(cart) ? cart : [];

        } catch (error) {

            return [];

        }
    }


    // SAVE CART

    function writeCart(cart) {

        localStorage.setItem(CART_KEY, JSON.stringify(cart));

        updateCartCount(cart);

    }


    // UPDATE CART COUNTER

    function updateCartCount(cart = readCart()) {

        const count = cart.reduce(
            (total, item) => total + Number(item.quantity || 1),
            0
        );

        document.querySelectorAll(".cart-count").forEach(counter => {
            counter.textContent = count;
        });

    }


    // FORMAT UGX

    function formatPrice(price) {

        return "UGX " + Number(price).toLocaleString("en-US");

    }


    // GET PRODUCT PRICE

    function getProductPrice(card) {

        const priceElement = card.querySelector(
            ".product-price, .price"
        );

        if (!priceElement) return 0;

        return Number(
            priceElement.textContent.replace(/[^0-9]/g, "")
        ) || 0;

    }


    // ADD PRODUCTS TO CART

    document.addEventListener("click", function (event) {

        const button = event.target.closest(".add-to-cart");

        if (!button) return;

        const card = button.closest(".product-card");

        if (!card) return;

        const name = card.querySelector("h3")?.textContent.trim()
            || "Nutrition product";

        const price = getProductPrice(card);

        const id = name.toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "");

        const cart = readCart();

        const existing = cart.find(item => item.id === id);

        if (existing) {

            existing.quantity++;

        } else {

            cart.push({
                id: id,
                name: name,
                price: price,
                quantity: 1
            });

        }

        writeCart(cart);

        const originalText = button.innerHTML;

        button.innerHTML =
            '<i class="bi bi-check-circle"></i> Added';

        button.disabled = true;

        setTimeout(() => {

            button.innerHTML = originalText;
            button.disabled = false;

        }, 1200);

    });


    // =====================================
    // SEARCH PRODUCTS
    // =====================================

    const searchButton = document.querySelector(
        ".header-icon:not(.cart-icon)"
    );

    searchButton?.addEventListener("click", function () {

        const searchTerm = prompt("What product are you looking for?");

        if (!searchTerm || !searchTerm.trim()) return;

        let found = false;

        document.querySelectorAll(".product-card").forEach(product => {

            const name = product.querySelector("h3")?.textContent || "";

            if (name.toLowerCase().includes(searchTerm.trim().toLowerCase())) {

                product.scrollIntoView({
                    behavior: "smooth",
                    block: "center"
                });

                found = true;

            }

        });

        if (!found) {

            alert("No matching products found. Please try again.");

        }

    });


    // =====================================
    // CART PAGE
    // =====================================

    const cartItems = document.getElementById("cartItems");
    const cartEmpty = document.getElementById("cartEmpty");
    const cartSummary = document.getElementById("cartSummary");
    const cartTotal = document.getElementById("cartTotal");


    function renderCart() {

        if (!cartItems) return;

        const cart = readCart();

        cartItems.replaceChildren();

        if (cart.length === 0) {

            if (cartEmpty) cartEmpty.hidden = false;

            if (cartSummary) cartSummary.hidden = true;

            return;

        }

        if (cartEmpty) cartEmpty.hidden = true;

        if (cartSummary) cartSummary.hidden = false;

        let total = 0;

        cart.forEach(item => {

            const quantity = Math.max(1, Number(item.quantity) || 1);

            const price = Math.max(0, Number(item.price) || 0);

            const itemTotal = price * quantity;

            total += itemTotal;

            const row = document.createElement("div");
            row.className = "cart-row";

            const info = document.createElement("div");
            info.className = "cart-row-info";

            const name = document.createElement("strong");
            name.textContent = item.name;

            const unitPrice = document.createElement("span");
            unitPrice.textContent = formatPrice(price);

            info.append(name, unitPrice);

            const quantityControls = document.createElement("div");
            quantityControls.className = "cart-quantity";

            const decrease = document.createElement("button");
            decrease.type = "button";
            decrease.textContent = "-";
            decrease.dataset.cartAction = "decrease";
            decrease.dataset.cartId = item.id;
            decrease.setAttribute("aria-label", "Decrease quantity");

            const quantityText = document.createElement("span");
            quantityText.textContent = quantity;

            const increase = document.createElement("button");
            increase.type = "button";
            increase.textContent = "+";
            increase.dataset.cartAction = "increase";
            increase.dataset.cartId = item.id;
            increase.setAttribute("aria-label", "Increase quantity");

            quantityControls.append(
                decrease,
                quantityText,
                increase
            );

            const rowTotal = document.createElement("strong");
            rowTotal.className = "cart-row-total";
            rowTotal.textContent = formatPrice(itemTotal);

            const remove = document.createElement("button");
            remove.type = "button";
            remove.className = "cart-remove";
            remove.dataset.cartAction = "remove";
            remove.dataset.cartId = item.id;
            remove.setAttribute("aria-label", "Remove item");
            remove.innerHTML = '<i class="bi bi-trash"></i>';

            row.append(
                info,
                quantityControls,
                rowTotal,
                remove
            );

            cartItems.appendChild(row);

        });

        if (cartTotal) {
            cartTotal.textContent = formatPrice(total);
        }

    }


    // CART BUTTON ACTIONS

    cartItems?.addEventListener("click", function (event) {

        const button = event.target.closest("[data-cart-action]");

        if (!button) return;

        const cart = readCart();

        const item = cart.find(
            entry => entry.id === button.dataset.cartId
        );

        if (!item) return;

        const action = button.dataset.cartAction;

        if (action === "increase") {
            item.quantity++;
        }

        if (action === "decrease") {
            item.quantity--;
        }

        if (action === "remove" || item.quantity <= 0) {

            const index = cart.indexOf(item);

            cart.splice(index, 1);

        }

        writeCart(cart);

        renderCart();

    });


    // =====================================
    // CHECKOUT PAGE
    // =====================================

    const checkoutItems = document.getElementById("checkoutItems");
    const checkoutEmpty = document.getElementById("checkoutEmpty");
    const checkoutSubtotal = document.getElementById("checkoutSubtotal");
    const checkoutDelivery = document.getElementById("checkoutDelivery");
    const checkoutTotal = document.getElementById("checkoutTotal");
    const checkoutForm = document.getElementById("checkoutForm");


    function renderCheckout() {

        if (!checkoutItems) return;

        const cart = readCart();

        checkoutItems.replaceChildren();

        if (cart.length === 0) {

            if (checkoutEmpty) {
                checkoutEmpty.hidden = false;
            }

            if (checkoutForm) {

                const submitButton = checkoutForm.querySelector('[type="submit"]');

                if (submitButton) submitButton.disabled = true;

            }

            if (checkoutSubtotal) {
                checkoutSubtotal.textContent = formatPrice(0);
            }

            if (checkoutTotal) {
                checkoutTotal.textContent = formatPrice(0);
            }

            if (checkoutDelivery) {
                checkoutDelivery.textContent = "To be confirmed";
            }

            return;

        }

        if (checkoutEmpty) {
            checkoutEmpty.hidden = true;
        }

        if (checkoutForm) {

            const submitButton = checkoutForm.querySelector('[type="submit"]');

            if (submitButton) submitButton.disabled = false;

        }

        let subtotal = 0;

        cart.forEach(item => {

            const quantity = Math.max(1, Number(item.quantity) || 1);

            const price = Math.max(0, Number(item.price) || 0);

            const itemTotal = price * quantity;

            subtotal += itemTotal;

            const row = document.createElement("div");
            row.className = "checkout-product-row";

            const details = document.createElement("div");

            const name = document.createElement("strong");
            name.textContent = item.name;

            const quantityText = document.createElement("small");
            quantityText.textContent = "Quantity: " + quantity;

            details.append(name, quantityText);

            const priceText = document.createElement("strong");
            priceText.textContent = formatPrice(itemTotal);

            row.append(details, priceText);

            checkoutItems.appendChild(row);

        });

        if (checkoutSubtotal) {
            checkoutSubtotal.textContent = formatPrice(subtotal);
        }

        if (checkoutDelivery) {
            checkoutDelivery.textContent = "To be confirmed";
        }

        if (checkoutTotal) {
            checkoutTotal.textContent = formatPrice(subtotal);
        }

    }


    // =====================================
    // SEND CUSTOMER ORDERS TO EMAIL
    // =====================================

    checkoutForm?.addEventListener("submit", async function (event) {

        event.preventDefault();

        const cart = readCart();

        if (cart.length === 0) {
            alert("Your shopping cart is empty.");
            return;
        }

        const submitButton = checkoutForm.querySelector('[type="submit"]');

        const originalButtonText = submitButton.innerHTML;

        const formData = new FormData(checkoutForm);

        const customerName =
            formData.get("firstName") + " " +
            formData.get("lastName");

        const orderDetails = cart.map(item => {

            const quantity = Math.max(1, Number(item.quantity) || 1);
            const price = Math.max(0, Number(item.price) || 0);

            return (
                item.name +
                " | Quantity: " + quantity +
                " | Unit price: " + formatPrice(price) +
                " | Total: " + formatPrice(price * quantity)
            );

        }).join("\n\n");

        const subtotal = cart.reduce((total, item) => {
            return total +
                (Math.max(0, Number(item.price) || 0) *
                Math.max(1, Number(item.quantity) || 1));
        }, 0);

        const orderData = {

            _subject: "NEW ORDER - 2M Nutrition",

            _template: "table",

            _replyto: formData.get("email"),

            name: customerName,

            email: formData.get("email"),

            phone: formData.get("phone"),

            delivery_address: formData.get("address"),

            city: formData.get("city"),

            country: formData.get("country"),

            payment_method: formData.get("payment"),

            additional_notes: formData.get("orderNotes") || "None",

            ordered_products: orderDetails,

            subtotal: formatPrice(subtotal),

            delivery: "To be confirmed",

            order_total_before_delivery: formatPrice(subtotal)

        };

        submitButton.disabled = true;
        submitButton.innerHTML =
            '<i class="bi bi-hourglass-split"></i> Sending order...';

        try {

            const response = await fetch(
                "https://formsubmit.co/ajax/mugandashawn1@gmail.com",
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json",
                        "Accept": "application/json"
                    },

                    body: JSON.stringify(orderData)
                }
            );

            const result = await response.json();

            if (!response.ok || result.success !== "true" &&
                result.success !== true) {

                throw new Error(
                    result.message || "Your order could not be sent."
                );

            }

            alert(
                "Thank you! Your order has been submitted. " +
                "Our team will contact you to confirm delivery."
            );

            // Keep the cart until the order has been reviewed.

        } catch (error) {

            console.error("Order submission error:", error);

            alert(
                "Sorry, we could not submit your order. " +
                "Please try again or call +256 779 211 787."
            );

        } finally {

            submitButton.disabled = false;
            submitButton.innerHTML = originalButtonText;

        }

    });

    // =====================================
    // INITIALIZE CART AND CHECKOUT
    // =====================================

    updateCartCount();

    renderCart();

    renderCheckout();

    console.log("2M Nutrition shopping cart and checkout loaded!");

});
