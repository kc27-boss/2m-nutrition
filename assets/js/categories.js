const categoryCatalog = {
    "weight-management": ["Metabolism Burner", "Lean Protein", "Fat Loss Support", "Appetite Control", "Carb Blocker", "Meal Replacement", "Green Tea Extract", "L-Carnitine", "CLA Softgels", "Garcinia Complex", "Fiber Support", "Weight Control Kit"],
    "kids-health": ["Kids Daily Multivitamin", "Omega-3 Gummies", "Vitamin C Gummies", "Calcium & D3", "Probiotic Gummies", "Immune Support", "Kids Zinc", "Brain Support", "Growth Nutrition", "Kids Iron", "Hydration Mix", "Wellness Bundle"],
    "womens-health": ["Women's Multivitamin", "Prenatal DHA", "Iron & Folic Acid", "Collagen Support", "Bone Health D3", "Hormone Balance", "Hair Skin Nails", "Women's Probiotic", "Calcium Complex", "Evening Primrose", "Energy Support", "Wellness Bundle"],
    "mens-health": ["Men's Multivitamin", "Testosterone Support", "Prostate Support", "Joint Complex", "Men's Energy", "Zinc & Magnesium", "Omega-3", "Heart Health", "Hair & Strength", "Daily Performance", "Creatine", "Wellness Bundle"],
    "body-building": ["Gold Standard Whey", "ISO Hydrolyzed Whey", "Mass Gainer", "Creatine Monohydrate", "Pre-Workout", "BCAA", "EAA Amino Acids", "L-Glutamine", "Whey Isolate", "Protein Bar", "Post-Workout", "Strength Bundle"],
    "personal-care": ["Daily Moisturizer", "Sunscreen SPF 50", "Gentle Face Cleanser", "Hand & Nail Care", "Body Lotion", "Hair Conditioner", "Antioxidant Serum", "Body Wash", "Lip Care", "Deodorant", "Shampoo", "Care Bundle"],
    "detox-wellness": ["Daily Greens", "Fiber Cleanse", "Milk Thistle", "Dandelion Support", "Probiotic Blend", "Herbal Detox Tea", "Digestive Enzyme", "Turmeric Complex", "Liver Support", "Apple Cider Blend", "Mineral Restore", "Wellness Bundle"],
    "organic-beverages": ["Organic Green Tea", "Cold Press Juice", "Coconut Water", "Organic Herbal Tea", "Berry Wellness Drink", "Ginger Turmeric Shot", "Aloe Vera Drink", "Protein Smoothie", "Moringa Drink", "Hibiscus Tea", "Energy Kombucha", "Organic Beverage Pack"]
};

document.addEventListener("DOMContentLoaded", function () {
    const grid = document.getElementById("categoryProducts");
    if (!grid) return;

    const names = categoryCatalog[grid.dataset.category] || [];
    const images = [
        "../../assets/images/products/7024032.avif",
        "../../assets/images/products/81N4cpwVPIL.jpg",
        "../../assets/images/products/6000200776589.jpg"
    ];

    grid.innerHTML = names.map((name, index) => `
        <div class="col-6 col-md-4 col-lg-3">
            <div class="product-card">
                <div class="product-image">
                    <img src="${images[index % images.length]}" alt="${name}">
                </div>
                <div class="product-info">
                    <h3>${name}</h3>
                    <p class="product-price">UGX ${(120000 + (index * 35000)).toLocaleString("en-US")}</p>
                    <button class="btn btn-success add-to-cart"><i class="bi bi-cart-plus"></i> Add to Cart</button>
                </div>
            </div>
        </div>
    `).join("");
});
