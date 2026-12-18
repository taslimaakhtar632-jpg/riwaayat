-- Run AFTER schema.sql
USE riwaayat;

-- Admin
INSERT INTO users (email, password_hash, full_name, role, country)
VALUES ('admin@riwaayat.com',
        '$2a$10$7TJBxQ/CQla84jqPBAKDeei7dBK18bLvttm3neQ5lbdHqLRFWkcEC', -- "Admin@123"
        'Riwaayat Admin', 'admin', 'Bangladesh');

-- Vendor users
INSERT INTO users (email, password_hash, full_name, role, country) VALUES
('lahore@riwaayat.com', '$2a$10$7TJBxQ/CQla84jqPBAKDeei7dBK18bLvttm3neQ5lbdHqLRFWkcEC', 'Lahore Couture House', 'vendor', 'Pakistan'),
('karachi@riwaayat.com','$2a$10$7TJBxQ/CQla84jqPBAKDeei7dBK18bLvttm3neQ5lbdHqLRFWkcEC', 'Karachi Bridal Studio', 'vendor', 'Pakistan'),
('sonargaon@riwaayat.com','$2a$10$7TJBxQ/CQla84jqPBAKDeei7dBK18bLvttm3neQ5lbdHqLRFWkcEC', 'Sonargaon Weavers', 'vendor', 'Bangladesh'),
('dhaka@riwaayat.com','$2a$10$7TJBxQ/CQla84jqPBAKDeei7dBK18bLvttm3neQ5lbdHqLRFWkcEC', 'Dhaka Heritage Looms', 'vendor', 'Bangladesh');

-- Vendor profiles
INSERT INTO vendors (user_id, business_name, origin_country, description, is_verified) VALUES
((SELECT id FROM users WHERE email='lahore@riwaayat.com'), 'Lahore Couture House', 'Pakistan', 'Master tailors of bridal lehengas & chiffon couture from Lahore.', 1),
((SELECT id FROM users WHERE email='karachi@riwaayat.com'), 'Karachi Bridal Studio', 'Pakistan', 'Bridal & walima silks made in Karachi.', 1),
((SELECT id FROM users WHERE email='sonargaon@riwaayat.com'), 'Sonargaon Weavers', 'Bangladesh', 'UNESCO-recognised Jamdani weavers from Sonargaon.', 1),
((SELECT id FROM users WHERE email='dhaka@riwaayat.com'), 'Dhaka Heritage Looms', 'Bangladesh', 'Heritage Dhakai Jamdani & muslin sarees.', 1);

-- Demo customer
INSERT INTO users (email, password_hash, full_name, role, country, city) VALUES
('demo@riwaayat.com', '$2a$10$7TJBxQ/CQla84jqPBAKDeei7dBK18bLvttm3neQ5lbdHqLRFWkcEC', 'Demo Customer', 'customer', 'United Arab Emirates', 'Dubai');

-- Products
SET @v_lahore  := (SELECT id FROM vendors WHERE business_name='Lahore Couture House');
SET @v_karachi := (SELECT id FROM vendors WHERE business_name='Karachi Bridal Studio');
SET @v_sonarg  := (SELECT id FROM vendors WHERE business_name='Sonargaon Weavers');
SET @v_dhaka   := (SELECT id FROM vendors WHERE business_name='Dhaka Heritage Looms');

INSERT INTO products (vendor_id, category, subcategory, name, slug, description, price_usd, fabric, origin, stock_status, stock_qty, sizes, primary_image, is_featured) VALUES
(@v_lahore,  'pakistani','formal',  'Noor Embroidered Lawn Suit',     'noor-embroidered-lawn-suit',
   'Hand-embellished lawn with organza dupatta. Perfect for Eid & weddings.', 185.00, 'Lawn',     'Pakistan',  'in-stock',   12, JSON_ARRAY('S','M','L','XL'),
   'https://images.unsplash.com/photo-1773439877245-79b5ac3244a8?w=800&q=80&auto=format&fit=crop', 1),

(@v_karachi, 'pakistani','wedding', 'Mehndi Chiffon Ensemble',        'mehndi-chiffon-ensemble',
   'Luxury chiffon with zardozi work for Mehndi ceremonies.',                420.00, 'Chiffon',  'Pakistan',  'in-stock',   8,  JSON_ARRAY('S','M','L'),
   'https://images.unsplash.com/photo-1773439878577-5969ffc1b198?w=800&q=80&auto=format&fit=crop', 1),

(@v_lahore,  'pakistani','casual',  'Sahar Printed Cotton Kurta',     'sahar-printed-cotton-kurta',
   'Breathable cotton kurta for everyday elegance.',                          95.00,  'Cotton',   'Pakistan',  'in-stock',   25, JSON_ARRAY('S','M','L','XL','XXL'),
   'https://images.unsplash.com/photo-1701252072712-e939599623f2?w=800&q=80&auto=format&fit=crop', 0),

(@v_lahore,  'pakistani','formal',  'Baraat Velvet Lehenga',          'baraat-velvet-lehenga',
   'Rich velvet lehenga with kundan embellishments for Baraat.',              680.00, 'Velvet',   'Pakistan',  'pre-order',  0,  JSON_ARRAY('S','M','L'),
   'https://images.unsplash.com/photo-1762201812658-3957eeb35b37?w=800&q=80&auto=format&fit=crop', 1),

(@v_karachi, 'pakistani','festive', 'Walima Silk Gown',                'walima-silk-gown',
   'Floor-length silk gown with pearl detailing for Walima.',                 550.00, 'Silk',     'Pakistan',  'in-stock',   6,  JSON_ARRAY('S','M','L'),
   'https://images.unsplash.com/photo-1747847471517-952a3eb93a89?w=800&q=80&auto=format&fit=crop', 0),

(@v_lahore,  'pakistani','formal',  'Shaadi Net Anarkali',             'shaadi-net-anarkali',
   'Net anarkali with mirror work — a Shaadi essential.',                     380.00, 'Net',      'Pakistan',  'in-stock',   10, JSON_ARRAY('S','M','L','XL'),
   'https://images.unsplash.com/photo-1773439877855-cd193d949717?w=800&q=80&auto=format&fit=crop', 0),

(@v_sonarg,  'jamdani','saree',     'Dhakai Jamdani Saree — Lal Paar','dhakai-jamdani-lal-paar',
   'Authentic white-and-red Dhakai Jamdani with traditional lal paar (red border). UNESCO heritage weave.', 320.00,
   'Jamdani Cotton', 'Bangladesh', 'in-stock', 15, JSON_ARRAY('Free Size'),
   'https://images.unsplash.com/photo-1678705730064-a7ecbab4b3fb?w=800&q=80&auto=format&fit=crop', 1),

(@v_sonarg,  'jamdani','saree',     'Traditional Jamdani — Floral',   'traditional-jamdani-floral',
   'Handwoven floral Jamdani from Narayanganj artisans.',                     280.00, 'Jamdani Cotton','Bangladesh','in-stock', 12, JSON_ARRAY('Free Size'),
   'https://images.unsplash.com/photo-1771507056578-f9675a2a8f8a?w=800&q=80&auto=format&fit=crop', 0),

(@v_dhaka,   'jamdani','saree',     'Bridal Jamdani — Red & Gold',    'bridal-jamdani-red-gold',
   'Premium bridal Jamdani with red base and gold jamdani work.',             450.00, 'Jamdani Silk','Bangladesh','pre-order', 0, JSON_ARRAY('Free Size'),
   'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=800&q=80&auto=format&fit=crop', 1),

(@v_sonarg,  'jamdani','saree',     'Half Silk Jamdani — Pohela Boishakh','half-silk-jamdani-pohela-boishakh',
   'Half-silk Jamdani for Pohela Boishakh & festive occasions.',              195.00, 'Half Silk','Bangladesh','in-stock', 18, JSON_ARRAY('Free Size'),
   'https://images.unsplash.com/photo-1679006831648-7c9ea12e5807?w=800&q=80&auto=format&fit=crop', 0),

(@v_dhaka,   'jamdani','saree',     'Geometric Jamdani — Teal',       'geometric-jamdani-teal',
   'Contemporary geometric patterns on classic Jamdani weave.',               340.00, 'Jamdani Cotton','Bangladesh','in-stock', 9, JSON_ARRAY('Free Size'),
   'https://images.unsplash.com/photo-1771654805161-442c6aab7b55?w=800&q=80&auto=format&fit=crop', 0),

(@v_karachi, 'pakistani','casual',  'Festive Lawn 3-Piece',           'festive-lawn-3-piece',
   'Printed lawn suit with chiffon dupatta for summer festivals.',            120.00, 'Lawn',    'Pakistan',  'sold-out', 0, JSON_ARRAY('S','M','L'),
   'https://images.unsplash.com/photo-1733470324488-d0e10d014d80?w=800&q=80&auto=format&fit=crop', 0),

(@v_karachi, 'pakistani','wedding', 'Royal Net Bridal',                'royal-net-bridal',
   'Heavy net bridal with crystal and sequin embroidery.',                    890.00, 'Net',     'Pakistan',  'pre-order', 0, JSON_ARRAY('S','M','L'),
   'https://images.unsplash.com/photo-1759906760638-eeffcb471e53?w=800&q=80&auto=format&fit=crop', 1),

(@v_sonarg,  'jamdani','saree',     'Muslin Jamdani — Ivory',         'muslin-jamdani-ivory',
   'Rare muslin Jamdani — the finest weave from Bangladesh.',                 520.00, 'Muslin',  'Bangladesh','pre-order', 0, JSON_ARRAY('Free Size'),
   'https://images.unsplash.com/photo-1756483492198-8ca91227489b?w=800&q=80&auto=format&fit=crop', 1),

(@v_lahore,  'pakistani','formal',  'Chiffon Party Wear',             'chiffon-party-wear',
   'Elegant chiffon with thread embroidery for parties.',                     245.00, 'Chiffon', 'Pakistan',  'in-stock',  14, JSON_ARRAY('S','M','L','XL'),
   'https://images.unsplash.com/photo-1705920824583-0e783235394d?w=800&q=80&auto=format&fit=crop', 0),

(@v_dhaka,   'jamdani','saree',     'Tangail Jamdani Saree',          'tangail-jamdani-saree',
   'Classic Tangail Jamdani with traditional par motifs.',                    265.00, 'Jamdani Cotton','Bangladesh','in-stock', 11, JSON_ARRAY('Free Size'),
   'https://images.unsplash.com/photo-1616986491129-3e37cb654c82?w=800&q=80&auto=format&fit=crop', 0);
