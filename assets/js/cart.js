(function () {
    "use strict";

    const CART_KEY = "2m-cart";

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
        window.dispatchEvent(new CustomEvent("2m-cart-updated", { detail: cart }));
    }

    function updateCartCount() {
        const count = getCart().reduce(
            (total, item) => total + Math.max(0, Number(item.quantity) || 0),
            0
        );

        document.querySelectorAll(".cart-count").forEach(function (element) {
            element.textContent = count;
            element.style.display = count > 0 ? "inline-flex" : "none";
        });
    }

    function formatUGX(value) {
        return "UGX " + Number(value || 0).toLocaleString("en-US");
    }

    function getImagePath(image) {
        if (!image) return "";
        if (/^(?:https?:)?\/\//.test(image) || image.startsWith("data:")) return image;

        const path = window.location.pathname.replace(/\\/g, "/");
        const prefix = path.includes("/pages/categories/")
            ? "../../"
            : path.includes("/pages/")
                ? "../"
                : "";

        return prefix + String(image).replace(/^\/+/, "");
    }

    function renderCartPage() {
        const container = document.getElementById("cartItems");
        if (!container) return;

        const cart = getCart();
        const empty = document.getElementById("cartEmpty");
        const layout = document.querySelector(".cart-layout");
        const summary = document.getElementById("cartSummary");
        const totalElement = document.getElementById("cartTotal");

        container.innerHTML = "";

        if (cart.length === 0) {
            if (empty) empty.hidden = false;
            if (layout) layout.classList.add("cart-layout-empty");
            if (summary) summary.hidden = true;
            return;
        }

        if (empty) empty.hidden = true;
        if (layout) layout.classList.remove("cart-layout-empty");
        if (summary) summary.hidden = false;

        let subtotal = 0;

        cart.forEach(function (item, index) {
            const quantity = Math.max(1, Number(item.quantity) || 1);
            const price = Math.max(0, Number(item.price) || 0);
            subtotal += quantity * price;

            const row = document.createElement("div");
            row.className = "cart-item";
            row.innerHTML =
                '<div class="cart-item-image">' +
                    '<img src="' + getImagePath(item.image) + '" alt="' + String(item.name || "").replace(/"/g, "&quot;") + '">' +
                '</div>' +
                '<div class="cart-item-details">' +
                    '<h3></h3>' +
                    '<strong class="cart-item-price">' + formatUGX(price) + '</strong>' +
                    '<div class="cart-item-actions">' +
                        '<div class="quantity-control">' +
                            '<button type="button" data-cart-action="decrease" data-cart-index="' + index + '" aria-label="Decrease quantity">−</button>' +
                            '<span>' + quantity + '</span>' +
                            '<button type="button" data-cart-action="increase" data-cart-index="' + index + '" aria-label="Increase quantity">+</button>' +
                        '</div>' +
                        '<button type="button" class="cart-remove" data-cart-action="remove" data-cart-index="' + index + '"><i class="bi bi-trash"></i> Remove</button>' +
                    '</div>' +
                '</div>';

            row.querySelector("h3").textContent = item.name || "Product";
            container.appendChild(row);
        });

        if (totalElement) totalElement.textContent = formatUGX(subtotal);
    }

    function handleCartAction(event) {
        const button = event.target.closest("[data-cart-action]");
        if (!button) return;

        const index = Number(button.dataset.cartIndex);
        const cart = getCart();
        if (!cart[index]) return;

        switch (button.dataset.cartAction) {
            case "increase":
                cart[index].quantity = Math.min(
                    99,
                    Math.max(1, Number(cart[index].quantity) || 1) + 1
                );
                break;
            case "decrease":
                cart[index].quantity = Math.max(1, Number(cart[index].quantity) || 1) - 1;
                if (cart[index].quantity < 1) cart.splice(index, 1);
                break;
            case "remove":
                cart.splice(index, 1);
                break;
        }

        saveCart(cart);
        renderCartPage();
    }

    window.TwoMCart = {
        get: getCart,
        save: saveCart,
        updateCount: updateCartCount,
        formatUGX: formatUGX
    };

    document.addEventListener("click", handleCartAction);
    document.addEventListener("DOMContentLoaded", function () {
        updateCartCount();
        renderCartPage();
    });
    window.addEventListener("storage", function (event) {
        if (event.key === CART_KEY) {
            updateCartCount();
            renderCartPage();
        }
    });
})();
