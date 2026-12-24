
document.addEventListener("DOMContentLoaded", function () {
    const readCart = () => {
        try { return JSON.parse(localStorage.getItem("2m-cart")) || []; }
        catch (_) { return []; }
    };

    const writeCart = (cart) => {
        try { localStorage.setItem("2m-cart", JSON.stringify(cart)); } catch (_) {}
        updateCartCount(cart);
    };

    const updateCartCount = (cart = readCart()) => {
        const count = cart.reduce((total, item) => total + Number(item.quantity || 1), 0);
        document.querySelectorAll(".cart-count").forEach((counter) => {
            counter.textContent = count;
        });
    };

    updateCartCount();

    document.querySelectorAll(".add-to-cart").forEach((button) => {
        button.addEventListener("click", () => {
            const card = button.closest(".product-card");
            const name = card?.querySelector("h3")?.textContent.trim() || "Nutrition product";
            const price = Number((card?.querySelector(".product-price")?.textContent || "0").replace(/[^0-9]/g, ""));
            const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
            const cart = readCart();
            const existing = cart.find((item) => item.id === id);

            if (existing) existing.quantity = Number(existing.quantity || 1) + 1;
            else cart.push({ id, name, price, quantity: 1 });

            writeCart(cart);
            const original = button.innerHTML;
            button.innerHTML = '<i class="bi bi-check-circle"></i> Added';
            button.disabled = true;
            setTimeout(() => {
                button.innerHTML = original;
                button.disabled = false;
            }, 1500);
        });
    });

    const searchButton = document.querySelector(".header-icon:not(.cart-icon)");
    searchButton?.addEventListener("click", () => {
        const searchTerm = prompt("What product are you looking for?");
        if (!searchTerm?.trim()) return;

        let found = false;
        document.querySelectorAll(".product-card").forEach((product) => {
            const name = product.querySelector("h3")?.textContent || "";
            if (name.toLowerCase().includes(searchTerm.trim().toLowerCase())) {
                product.scrollIntoView({ behavior: "smooth", block: "center" });
                found = true;
            }
        });

        if (!found) alert("No matching products found. Please try another search.");
    });

    const cartItems = document.getElementById("cartItems");
    if (cartItems) renderCart();

    function renderCart() {
        const cart = readCart();
        const empty = document.getElementById("cartEmpty");
        const summary = document.getElementById("cartSummary");
        cartItems.innerHTML = "";

        if (!cart.length) {
            if (empty) empty.hidden = false;
            if (summary) summary.hidden = true;
            return;
        }
        if (empty) empty.hidden = true;
        if (summary) summary.hidden = false;

        let total = 0;
        cart.forEach((item) => {
            total += item.price * item.quantity;
            const row = document.createElement("div");
            row.className = "cart-row";
            row.innerHTML = `
                <div class="cart-row-info"><strong>${escapeHtml(item.name)}</strong><span>UGX ${Number(item.price).toLocaleString("en-US")}</span></div>
                <div class="cart-quantity">
                    <button type="button" data-cart-action="decrease" data-cart-id="${item.id}">-</button>
                    <span>${item.quantity}</span>
                    <button type="button" data-cart-action="increase" data-cart-id="${item.id}">+</button>
                </div>
                <strong class="cart-row-total">UGX ${(item.price * item.quantity).toLocaleString("en-US")}</strong>
                <button class="cart-remove" type="button" data-cart-action="remove" data-cart-id="${item.id}" aria-label="Remove item"><i class="bi bi-trash"></i></button>`;
            cartItems.appendChild(row);
        });
        document.getElementById("cartTotal")?.replaceChildren(document.createTextNode(`UGX ${total.toLocaleString("en-US")}`));
    }

    cartItems?.addEventListener("click", (event) => {
        const button = event.target.closest("[data-cart-action]");
        if (!button) return;
        const cart = readCart();
        const item = cart.find((entry) => entry.id === button.dataset.cartId);
        if (!item) return;
        if (button.dataset.cartAction === "increase") item.quantity++;
        if (button.dataset.cartAction === "decrease") item.quantity--;
        if (button.dataset.cartAction === "remove" || item.quantity <= 0) {
            cart.splice(cart.indexOf(item), 1);
        }
        writeCart(cart);
        renderCart();
    });

    function escapeHtml(value) {
        const element = document.createElement("div");
        element.textContent = value;
        return element.innerHTML;
    }
});
