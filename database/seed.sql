USE `2m_nutrition`;
INSERT INTO products (
        category_id,
        name,
        slug,
        description,
        price,
        image,
        stock_quantity,
        status
    )
SELECT c.id,
    p.name,
    p.slug,
    p.description,
    0,
    CONCAT('assets/images/source/products/', p.image),
    0,
    'active'
FROM categories c
    JOIN (
        SELECT 'weight-management' AS category_slug,
            'Metabolism Burner' AS name,
            'weight-management-metabolism-burner' AS slug,
            'Supports an active metabolism as part of a balanced weight-management routine.' AS description,
            'lilcritters-1777732458206.jpeg' AS image
        UNION ALL
        SELECT 'weight-management',
            'Lean Protein',
            'weight-management-lean-protein',
            'High-quality protein to support satiety and lean muscle maintenance.',
            'forever-marine-collagen-1777729805761.jpeg'
        UNION ALL
        SELECT 'weight-management',
            'Fat Loss Support',
            'weight-management-fat-loss-support',
            'A stimulant-conscious blend designed to complement diet and exercise.',
            'azo-1777731268440.jpeg'
        UNION ALL
        SELECT 'weight-management',
            'Appetite Control',
            'weight-management-appetite-control',
            'Fiber and botanical support for mindful portion control.',
            'maca-root-1777972553026.jpeg'
        UNION ALL
        SELECT 'weight-management',
            'Carb Blocker',
            'weight-management-carb-blocker',
            'Helps support carbohydrate management alongside balanced meals.',
            'vitolise-men-1777972903602.jpeg'
        UNION ALL
        SELECT 'weight-management',
            'Meal Replacement',
            'weight-management-meal-replacement',
            'A convenient balanced meal with protein, fiber and essential nutrients.',
            'centrum-women-50-1777731290029.jpeg'
        UNION ALL
        SELECT 'weight-management',
            'Green Tea Extract',
            'weight-management-green-tea-extract',
            'Green tea catechins and antioxidants for everyday metabolic support.',
            'zoo-friends-multi-gummies-1777731391945.jpeg'
        UNION ALL
        SELECT 'weight-management',
            'L-Carnitine',
            'weight-management-l-carnitine',
            'Supports the transport of fatty acids used during physical activity.',
            'neocell-super-collagen-peptide-1777638668333.jpeg'
        UNION ALL
        SELECT 'weight-management',
            'CLA Softgels',
            'weight-management-cla-softgels',
            'Conjugated linoleic acid softgels to complement body-composition goals.',
            'gold-standard-whey-1777982479221.jpeg'
        UNION ALL
        SELECT 'weight-management',
            'Garcinia Complex',
            'weight-management-garcinia-complex',
            'Botanical Garcinia support for a healthy weight-management plan.',
            'magnesium-glycinate-1777974719313.jpeg'
        UNION ALL
        SELECT 'weight-management',
            'Fiber Support',
            'weight-management-fiber-support',
            'Soluble fiber for digestive regularity and feeling full.',
            'ambec-detox-care-1777980609800.jpeg'
        UNION ALL
        SELECT 'weight-management',
            'Weight Control Kit',
            'weight-management-weight-control-kit',
            'A complete starter pack for nutrition, movement and daily tracking.',
            'forever-kids-1777732621139.jpeg'
        UNION ALL
        SELECT 'kids-health',
            'Kids Daily Multivitamin',
            'kids-health-kids-daily-multivitamin',
            'Age-appropriate daily vitamins for growing bodies and routines.',
            'lilcritters-1777732458206.jpeg'
        UNION ALL
        SELECT 'kids-health',
            'Omega-3 Gummies',
            'kids-health-omega-3-gummies',
            'Kid-friendly DHA and EPA gummies supporting brain and eye health.',
            'forever-marine-collagen-1777729805761.jpeg'
        UNION ALL
        SELECT 'kids-health',
            'Vitamin C Gummies',
            'kids-health-vitamin-c-gummies',
            'A tasty vitamin C gummy for normal immune function.',
            'azo-1777731268440.jpeg'
        UNION ALL
        SELECT 'kids-health',
            'Calcium & D3',
            'kids-health-calcium-d3',
            'Calcium and vitamin D to help support growing bones and teeth.',
            'maca-root-1777972553026.jpeg'
        UNION ALL
        SELECT 'kids-health',
            'Probiotic Gummies',
            'kids-health-probiotic-gummies',
            'Friendly cultures in a convenient gummy for digestive balance.',
            'vitolise-men-1777972903602.jpeg'
        UNION ALL
        SELECT 'kids-health',
            'Immune Support',
            'kids-health-immune-support',
            'Vitamin and mineral support for children''s normal immune health.',
            'centrum-women-50-1777731290029.jpeg'
        UNION ALL
        SELECT 'kids-health',
            'Kids Zinc',
            'kids-health-kids-zinc',
            'Zinc to support normal growth, immunity and cognitive development.',
            'zoo-friends-multi-gummies-1777731391945.jpeg'
        UNION ALL
        SELECT 'kids-health',
            'Brain Support',
            'kids-health-brain-support',
            'Nutrients selected to support concentration and healthy development.',
            'neocell-super-collagen-peptide-1777638668333.jpeg'
        UNION ALL
        SELECT 'kids-health',
            'Growth Nutrition',
            'kids-health-growth-nutrition',
            'A balanced nutritional blend for active, growing children.',
            'gold-standard-whey-1777982479221.jpeg'
        UNION ALL
        SELECT 'kids-health',
            'Kids Iron',
            'kids-health-kids-iron',
            'Gentle iron support for normal energy and red blood cell formation.',
            'magnesium-glycinate-1777974719313.jpeg'
        UNION ALL
        SELECT 'kids-health',
            'Hydration Mix',
            'kids-health-hydration-mix',
            'Lightly flavored electrolytes for fluid replacement after activity.',
            'ambec-detox-care-1777980609800.jpeg'
        UNION ALL
        SELECT 'kids-health',
            'Wellness Bundle',
            'kids-health-wellness-bundle',
            'A daily bundle covering children''s foundational wellness needs.',
            'forever-kids-1777732621139.jpeg'
        UNION ALL
        SELECT 'womens-health',
            'Women''s Multivitamin',
            'womens-health-womens-multivitamin',
            'Daily vitamins and minerals tailored for women''s nutritional needs.',
            'lilcritters-1777732458206.jpeg'
        UNION ALL
        SELECT 'womens-health',
            'Prenatal DHA',
            'womens-health-prenatal-dha',
            'DHA and folate support for maternal and fetal nutritional needs.',
            'forever-marine-collagen-1777729805761.jpeg'
        UNION ALL
        SELECT 'womens-health',
            'Iron & Folic Acid',
            'womens-health-iron-folic-acid',
            'Supports healthy energy and red blood cell formation.',
            'azo-1777731268440.jpeg'
        UNION ALL
        SELECT 'womens-health',
            'Collagen Support',
            'womens-health-collagen-support',
            'Collagen nutrients for healthy-looking skin, hair and joints.',
            'maca-root-1777972553026.jpeg'
        UNION ALL
        SELECT 'womens-health',
            'Bone Health D3',
            'womens-health-bone-health-d3',
            'Calcium and vitamin D support for strong bones.',
            'vitolise-men-1777972903602.jpeg'
        UNION ALL
        SELECT 'womens-health',
            'Hormone Balance',
            'womens-health-hormone-balance',
            'Botanical and nutrient support for monthly wellness balance.',
            'centrum-women-50-1777731290029.jpeg'
        UNION ALL
        SELECT 'womens-health',
            'Hair Skin Nails',
            'womens-health-hair-skin-nails',
            'Biotin and key nutrients for healthy hair, skin and nails.',
            'zoo-friends-multi-gummies-1777731391945.jpeg'
        UNION ALL
        SELECT 'womens-health',
            'Women''s Probiotic',
            'womens-health-womens-probiotic',
            'Targeted cultures to support digestive and intimate wellness.',
            'neocell-super-collagen-peptide-1777638668333.jpeg'
        UNION ALL
        SELECT 'womens-health',
            'Calcium Complex',
            'womens-health-calcium-complex',
            'Calcium with cofactors for bone and muscle support.',
            'gold-standard-whey-1777982479221.jpeg'
        UNION ALL
        SELECT 'womens-health',
            'Evening Primrose',
            'womens-health-evening-primrose',
            'Evening primrose oil for women''s comfort and skin health.',
            'magnesium-glycinate-1777974719313.jpeg'
        UNION ALL
        SELECT 'womens-health',
            'Energy Support',
            'womens-health-energy-support',
            'B vitamins and iron for normal energy release.',
            'ambec-detox-care-1777980609800.jpeg'
        UNION ALL
        SELECT 'womens-health',
            'Wellness Bundle',
            'womens-health-wellness-bundle',
            'A foundation of daily support for women''s overall wellness.',
            'forever-kids-1777732621139.jpeg'
        UNION ALL
        SELECT 'mens-health',
            'Men''s Multivitamin',
            'mens-health-mens-multivitamin',
            'A complete daily vitamin and mineral foundation for men.',
            'lilcritters-1777732458206.jpeg'
        UNION ALL
        SELECT 'mens-health',
            'Testosterone Support',
            'mens-health-testosterone-support',
            'Zinc and botanical support for normal male health and vitality.',
            'forever-marine-collagen-1777729805761.jpeg'
        UNION ALL
        SELECT 'mens-health',
            'Prostate Support',
            'mens-health-prostate-support',
            'Saw palmetto and nutrients for male urinary and prostate health.',
            'azo-1777731268440.jpeg'
        UNION ALL
        SELECT 'mens-health',
            'Joint Complex',
            'mens-health-joint-complex',
            'Glucosamine and botanicals to support everyday joint comfort.',
            'maca-root-1777972553026.jpeg'
        UNION ALL
        SELECT 'mens-health',
            'Men''s Energy',
            'mens-health-mens-energy',
            'B vitamins and adaptogens for sustained, normal energy.',
            'vitolise-men-1777972903602.jpeg'
        UNION ALL
        SELECT 'mens-health',
            'Zinc & Magnesium',
            'mens-health-zinc-magnesium',
            'Essential minerals for recovery, sleep and normal testosterone.',
            'centrum-women-50-1777731290029.jpeg'
        UNION ALL
        SELECT 'mens-health',
            'Omega-3',
            'mens-health-omega-3',
            'Fish oil for heart, brain and healthy inflammatory function.',
            'zoo-friends-multi-gummies-1777731391945.jpeg'
        UNION ALL
        SELECT 'mens-health',
            'Heart Health',
            'mens-health-heart-health',
            'Cardiovascular nutrients including omega-3 and CoQ10.',
            'neocell-super-collagen-peptide-1777638668333.jpeg'
        UNION ALL
        SELECT 'mens-health',
            'Hair & Strength',
            'mens-health-hair-strength',
            'Key nutrients supporting healthy hair and physical strength.',
            'gold-standard-whey-1777982479221.jpeg'
        UNION ALL
        SELECT 'mens-health',
            'Daily Performance',
            'mens-health-daily-performance',
            'A broad nutritional formula for active men.',
            'magnesium-glycinate-1777974719313.jpeg'
        UNION ALL
        SELECT 'mens-health',
            'Creatine',
            'mens-health-creatine',
            'Creatine monohydrate for strength and high-intensity performance.',
            'ambec-detox-care-1777980609800.jpeg'
        UNION ALL
        SELECT 'mens-health',
            'Wellness Bundle',
            'mens-health-wellness-bundle',
            'Daily essentials for men''s long-term health and vitality.',
            'forever-kids-1777732621139.jpeg'
        UNION ALL
        SELECT 'body-building',
            'Gold Standard Whey',
            'body-building-gold-standard-whey',
            'Fast-mixing whey protein for muscle recovery and daily protein intake.',
            'lilcritters-1777732458206.jpeg'
        UNION ALL
        SELECT 'body-building',
            'ISO Hydrolyzed Whey',
            'body-building-iso-hydrolyzed-whey',
            'Hydrolyzed whey isolate for lean protein and fast post-workout use.',
            'forever-marine-collagen-1777729805761.jpeg'
        UNION ALL
        SELECT 'body-building',
            'Mass Gainer',
            'body-building-mass-gainer',
            'Calorie-dense protein and carbohydrate support for gaining mass.',
            'azo-1777731268440.jpeg'
        UNION ALL
        SELECT 'body-building',
            'Creatine Monohydrate',
            'body-building-creatine-monohydrate',
            'Pure creatine for improved strength and repeated high-intensity exercise.',
            'maca-root-1777972553026.jpeg'
        UNION ALL
        SELECT 'body-building',
            'Pre-Workout',
            'body-building-pre-workout',
            'Caffeine, amino acids and performance ingredients before training.',
            'vitolise-men-1777972903602.jpeg'
        UNION ALL
        SELECT 'body-building',
            'BCAA',
            'body-building-bcaa',
            'Leucine, isoleucine and valine for intra-workout muscle support.',
            'centrum-women-50-1777731290029.jpeg'
        UNION ALL
        SELECT 'body-building',
            'EAA Amino Acids',
            'body-building-eaa-amino-acids',
            'All essential amino acids for training recovery and muscle protein synthesis.',
            'zoo-friends-multi-gummies-1777731391945.jpeg'
        UNION ALL
        SELECT 'body-building',
            'L-Glutamine',
            'body-building-l-glutamine',
            'An amino acid supplement for recovery and exercise support.',
            'neocell-super-collagen-peptide-1777638668333.jpeg'
        UNION ALL
        SELECT 'body-building',
            'Whey Isolate',
            'body-building-whey-isolate',
            'Low-lactose, high-purity protein with minimal carbohydrates.',
            'gold-standard-whey-1777982479221.jpeg'
        UNION ALL
        SELECT 'body-building',
            'Protein Bar',
            'body-building-protein-bar',
            'A portable protein snack for workouts and busy days.',
            'magnesium-glycinate-1777974719313.jpeg'
        UNION ALL
        SELECT 'body-building',
            'Post-Workout',
            'body-building-post-workout',
            'Protein and carbohydrate formula for post-training recovery.',
            'ambec-detox-care-1777980609800.jpeg'
        UNION ALL
        SELECT 'body-building',
            'Strength Bundle',
            'body-building-strength-bundle',
            'Core protein, creatine and recovery support for strength training.',
            'forever-kids-1777732621139.jpeg'
        UNION ALL
        SELECT 'personal-care',
            'Daily Moisturizer',
            'personal-care-daily-moisturizer',
            'Lightweight daily hydration for soft, comfortable skin.',
            'lilcritters-1777732458206.jpeg'
        UNION ALL
        SELECT 'personal-care',
            'Sunscreen SPF 50',
            'personal-care-sunscreen-spf-50',
            'Broad-spectrum daily protection against UVA and UVB rays.',
            'forever-marine-collagen-1777729805761.jpeg'
        UNION ALL
        SELECT 'personal-care',
            'Gentle Face Cleanser',
            'personal-care-gentle-face-cleanser',
            'Low-irritation cleanser for removing dirt and makeup.',
            'azo-1777731268440.jpeg'
        UNION ALL
        SELECT 'personal-care',
            'Hand & Nail Care',
            'personal-care-hand-nail-care',
            'Moisturizing treatment for dry hands and brittle nails.',
            'maca-root-1777972553026.jpeg'
        UNION ALL
        SELECT 'personal-care',
            'Body Lotion',
            'personal-care-body-lotion',
            'Fast-absorbing lotion for all-over skin hydration.',
            'vitolise-men-1777972903602.jpeg'
        UNION ALL
        SELECT 'personal-care',
            'Hair Conditioner',
            'personal-care-hair-conditioner',
            'Nourishing conditioner for smoother, easier-to-style hair.',
            'centrum-women-50-1777731290029.jpeg'
        UNION ALL
        SELECT 'personal-care',
            'Antioxidant Serum',
            'personal-care-antioxidant-serum',
            'Serum with antioxidants for brighter, revitalized-looking skin.',
            'zoo-friends-multi-gummies-1777731391945.jpeg'
        UNION ALL
        SELECT 'personal-care',
            'Body Wash',
            'personal-care-body-wash',
            'Refreshing everyday cleansing for the body.',
            'neocell-super-collagen-peptide-1777638668333.jpeg'
        UNION ALL
        SELECT 'personal-care',
            'Lip Care',
            'personal-care-lip-care',
            'Protective balm for dry, chapped lips.',
            'gold-standard-whey-1777982479221.jpeg'
        UNION ALL
        SELECT 'personal-care',
            'Deodorant',
            'personal-care-deodorant',
            'Everyday odor protection with a fresh clean finish.',
            'magnesium-glycinate-1777974719313.jpeg'
        UNION ALL
        SELECT 'personal-care',
            'Shampoo',
            'personal-care-shampoo',
            'Daily shampoo for clean, manageable hair.',
            'ambec-detox-care-1777980609800.jpeg'
        UNION ALL
        SELECT 'personal-care',
            'Care Bundle',
            'personal-care-care-bundle',
            'A complete personal-care set for head-to-toe routines.',
            'forever-kids-1777732621139.jpeg'
        UNION ALL
        SELECT 'detox-wellness',
            'Daily Greens',
            'detox-wellness-daily-greens',
            'A convenient blend of greens, plants and antioxidants.',
            'lilcritters-1777732458206.jpeg'
        UNION ALL
        SELECT 'detox-wellness',
            'Fiber Cleanse',
            'detox-wellness-fiber-cleanse',
            'Plant fiber for digestive regularity and gentle cleanse routines.',
            'forever-marine-collagen-1777729805761.jpeg'
        UNION ALL
        SELECT 'detox-wellness',
            'Milk Thistle',
            'detox-wellness-milk-thistle',
            'Milk thistle botanical support for normal liver function.',
            'azo-1777731268440.jpeg'
        UNION ALL
        SELECT 'detox-wellness',
            'Dandelion Support',
            'detox-wellness-dandelion-support',
            'Dandelion root for digestive and natural fluid balance support.',
            'maca-root-1777972553026.jpeg'
        UNION ALL
        SELECT 'detox-wellness',
            'Probiotic Blend',
            'detox-wellness-probiotic-blend',
            'Multiple probiotic strains for digestive microbiome balance.',
            'vitolise-men-1777972903602.jpeg'
        UNION ALL
        SELECT 'detox-wellness',
            'Herbal Detox Tea',
            'detox-wellness-herbal-detox-tea',
            'Caffeine-free herbal tea for daily hydration and wellness.',
            'centrum-women-50-1777731290029.jpeg'
        UNION ALL
        SELECT 'detox-wellness',
            'Digestive Enzyme',
            'detox-wellness-digestive-enzyme',
            'Enzymes that help break down proteins, fats and carbohydrates.',
            'zoo-friends-multi-gummies-1777731391945.jpeg'
        UNION ALL
        SELECT 'detox-wellness',
            'Turmeric Complex',
            'detox-wellness-turmeric-complex',
            'Turmeric and black pepper for antioxidant and joint support.',
            'neocell-super-collagen-peptide-1777638668333.jpeg'
        UNION ALL
        SELECT 'detox-wellness',
            'Liver Support',
            'detox-wellness-liver-support',
            'A botanical formula supporting normal liver and detox pathways.',
            'gold-standard-whey-1777982479221.jpeg'
        UNION ALL
        SELECT 'detox-wellness',
            'Apple Cider Blend',
            'detox-wellness-apple-cider-blend',
            'Apple cider vinegar with botanicals for digestive support.',
            'magnesium-glycinate-1777974719313.jpeg'
        UNION ALL
        SELECT 'detox-wellness',
            'Mineral Restore',
            'detox-wellness-mineral-restore',
            'Electrolytes and trace minerals for hydration and daily balance.',
            'ambec-detox-care-1777980609800.jpeg'
        UNION ALL
        SELECT 'detox-wellness',
            'Wellness Bundle',
            'detox-wellness-wellness-bundle',
            'Digestive, liver and hydration support for a wellness reset.',
            'forever-kids-1777732621139.jpeg'
        UNION ALL
        SELECT 'organic-beverages',
            'Organic Green Tea',
            'organic-beverages-organic-green-tea',
            'Organic green tea for a light antioxidant-rich drink.',
            'lilcritters-1777732458206.jpeg'
        UNION ALL
        SELECT 'organic-beverages',
            'Cold Press Juice',
            'organic-beverages-cold-press-juice',
            'Fresh pressed fruit and vegetable juice.',
            'forever-marine-collagen-1777729805761.jpeg'
        UNION ALL
        SELECT 'organic-beverages',
            'Coconut Water',
            'organic-beverages-coconut-water',
            'Naturally refreshing coconut water with electrolytes.',
            'azo-1777731268440.jpeg'
        UNION ALL
        SELECT 'organic-beverages',
            'Organic Herbal Tea',
            'organic-beverages-organic-herbal-tea',
            'Caffeine-free organic herbs for soothing hydration.',
            'maca-root-1777972553026.jpeg'
        UNION ALL
        SELECT 'organic-beverages',
            'Berry Wellness Drink',
            'organic-beverages-berry-wellness-drink',
            'A fruit-forward drink with berries and wellness nutrients.',
            'vitolise-men-1777972903602.jpeg'
        UNION ALL
        SELECT 'organic-beverages',
            'Ginger Turmeric Shot',
            'organic-beverages-ginger-turmeric-shot',
            'Concentrated ginger and turmeric for a warming daily shot.',
            'centrum-women-50-1777731290029.jpeg'
        UNION ALL
        SELECT 'organic-beverages',
            'Aloe Vera Drink',
            'organic-beverages-aloe-vera-drink',
            'Refreshing aloe vera drink for digestive hydration.',
            'zoo-friends-multi-gummies-1777731391945.jpeg'
        UNION ALL
        SELECT 'organic-beverages',
            'Protein Smoothie',
            'organic-beverages-protein-smoothie',
            'Ready-to-blend protein drink for convenient nutrition.',
            'neocell-super-collagen-peptide-1777638668333.jpeg'
        UNION ALL
        SELECT 'organic-beverages',
            'Moringa Drink',
            'organic-beverages-moringa-drink',
            'Moringa-based refreshment with naturally occurring plant nutrients.',
            'gold-standard-whey-1777982479221.jpeg'
        UNION ALL
        SELECT 'organic-beverages',
            'Hibiscus Tea',
            'organic-beverages-hibiscus-tea',
            'Tart organic hibiscus tea served hot or cold.',
            'magnesium-glycinate-1777974719313.jpeg'
        UNION ALL
        SELECT 'organic-beverages',
            'Energy Kombucha',
            'organic-beverages-energy-kombucha',
            'Naturally fermented tea with a lively, refreshing flavor.',
            'ambec-detox-care-1777980609800.jpeg'
        UNION ALL
        SELECT 'organic-beverages',
            'Organic Beverage Pack',
            'organic-beverages-organic-beverage-pack',
            'A mixed selection of organic drinks for every day.',
            'forever-kids-1777732621139.jpeg'
    ) AS p ON p.category_slug = c.slug;