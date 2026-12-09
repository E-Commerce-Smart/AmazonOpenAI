// OWNER: Wadea (wadea) — DEMO data for the whole team: many varied companies, products, services, venues,
// catering offers and reviews, so every listing page has something to show.
//
//   npm run seed:demo -- https://<project>-default-rtdb.<region>.firebasedatabase.app   (adds the demo records)
//   npm run seed:demo -- --file                                                         (only writes demo-data/database.json, for "Import JSON")
//
// Safe to run: demo ids start with "demo-", the records are ADDED next to the existing ones (nothing is deleted)
// and running it twice just writes the same records again. Writing without a login only works while the
// database rules are open (test mode). All demo records are fake and every price is in JOD.
import { mkdirSync, writeFileSync } from 'node:fs';

const NOW = '2026-12-01T09:00:00.000Z';
const AVAILABLE_FROM = '2026-12-01';
const AVAILABLE_TO = '2027-12-31';

const picture = (seed) => `https://picsum.photos/seed/${seed}/800/600`;
const slugOf = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const average = (numbers) => Math.round((numbers.reduce((sum, value) => sum + value, 0) / numbers.length) * 10) / 10;
const asRecords = (rows) => Object.fromEntries(rows.map((row) => [row.id, row]));
const baseOf = (id, daysAgo = 0) => {
  const created = new Date(Date.parse(NOW) - daysAgo * 86_400_000).toISOString();
  return { id, createdAt: created, updatedAt: created };
};

// ---------------------------------------------------------------- categories
const CATEGORY_NAMES = {
  product: ['Furniture & Seating', 'Lighting & Sound', 'Stages & Screens', 'Tents & Outdoor', 'Decor & Flowers', 'Tableware & Linen'],
  service: ['Event Planning', 'Photography & Video', 'Decoration Design', 'Technical Crew', 'Transport & Delivery'],
  venue: ['Wedding Halls', 'Gardens & Outdoor', 'Meeting & Conference Rooms'],
  catering: ['Buffets', 'Desserts & Sweets', 'Coffee & Drinks', 'Live Stations'],
};
const CATEGORY_ICONS = ['chair', 'speaker', 'screen', 'tent', 'flower', 'plate'];

const categories = Object.entries(CATEGORY_NAMES).flatMap(([type, names]) =>
  names.map((name, index) => ({
    ...baseOf(`demo-cat-${type}-${index + 1}`, 30),
    type,
    name,
    slug: slugOf(name),
    icon: CATEGORY_ICONS[index % CATEGORY_ICONS.length],
    sortOrder: index + 1,
    isActive: true,
  })),
);
const categoryId = (type, number) => `demo-cat-${type}-${number}`;

// ---------------------------------------------------------------- companies
// [key, name, kinds, city, address, businessType, status]
const COMPANY_ROWS = [
  ['amman-rentals', 'Amman Event Rentals', ['equipment'], 'Amman', 'Abdali Boulevard, Building 14', 'Equipment rental', 'approved'],
  ['petra-sound', 'Petra Sound & Light', ['equipment', 'service'], 'Amman', 'Wasfi Al-Tal Street 220', 'Audio, lighting and crew', 'approved'],
  ['golden-hour', 'Golden Hour Studio', ['service'], 'Amman', 'Rainbow Street 8', 'Photography and video', 'approved'],
  ['cedar-planners', 'Cedar Event Planners', ['service'], 'Irbid', 'University Street 41', 'Event planning and decoration', 'approved'],
  ['jerash-gardens', 'Jerash Garden Venues', ['venue'], 'Jerash', 'Old Road 3, near the ruins', 'Garden and outdoor venues', 'approved'],
  ['dead-sea-halls', 'Dead Sea Resort Halls', ['venue'], 'Madaba', 'Dead Sea Road, km 52', 'Resort halls and conference rooms', 'approved'],
  ['levant-table', 'Levant Table Catering', ['catering'], 'Amman', 'Industrial Zone, Street 5', 'Catering', 'approved'],
  ['sweet-dunes', 'Sweet Dunes Desserts', ['catering'], 'Aqaba', 'Corniche Street 19', 'Desserts and coffee', 'approved'],
  ['zarqa-tents', 'Zarqa Tents & Outdoor', ['equipment'], 'Zarqa', 'Free Zone Road 7', 'Tents and outdoor equipment', 'pending'],
  ['old-city-decor', 'Old City Decor', ['equipment', 'service'], 'Salt', 'Hammam Street 12', 'Decor and flowers', 'suspended'],
];
const COMPANY_NUMBER = Object.fromEntries(COMPANY_ROWS.map(([key], index) => [key, index + 1]));
const companyId = (key) => `demo-company-${COMPANY_NUMBER[key]}`;
const companyName = (key) => COMPANY_ROWS.find((row) => row[0] === key)[1];
const companySnapshot = (key) => ({ name: companyName(key), logoUrl: picture(`logo-${key}`) });

// ---------------------------------------------------------------- products
// [name, category number, company key, offerType, salePrice, rentPerDay, total, sold, condition, city, tags, status]
const PRODUCT_ROWS = [
  ['Chiavari Chair - Gold', 1, 'amman-rentals', 'both', 18, 2, 300, 20, 'new', 'Amman', ['chairs', 'wedding', 'gold'], 'published'],
  ['Banquet Round Table 180 cm', 1, 'amman-rentals', 'rent', null, 6, 60, 0, 'good', 'Amman', ['tables', 'banquet'], 'published'],
  ['Velvet Lounge Sofa', 1, 'amman-rentals', 'rent', null, 35, 12, 0, 'like-new', 'Amman', ['sofa', 'lounge', 'vip'], 'published'],
  ['Folding Chair - White', 1, 'zarqa-tents', 'sale', 9, null, 500, 140, 'new', 'Zarqa', ['chairs', 'budget'], 'pending-review'],
  ['LED Wall 3x2 m', 3, 'petra-sound', 'rent', null, 220, 4, 0, 'like-new', 'Amman', ['led', 'screen', 'stage'], 'published'],
  ['Modular Stage 4x3 m', 3, 'petra-sound', 'rent', null, 150, 6, 0, 'good', 'Amman', ['stage', 'platform'], 'published'],
  ['Projector 6000 Lumens', 3, 'petra-sound', 'both', 950, 45, 10, 2, 'good', 'Amman', ['projector', 'conference'], 'published'],
  ['Line Array Speaker Set', 2, 'petra-sound', 'rent', null, 180, 8, 0, 'good', 'Amman', ['sound', 'speakers', 'concert'], 'published'],
  ['Wireless Microphone Pair', 2, 'petra-sound', 'both', 260, 25, 20, 4, 'new', 'Amman', ['microphone', 'speech'], 'published'],
  ['Moving Head Light', 2, 'petra-sound', 'rent', null, 40, 24, 0, 'fair', 'Amman', ['lights', 'dj', 'party'], 'published'],
  ['Warm String Lights 20 m', 2, 'amman-rentals', 'both', 22, 3, 150, 31, 'new', 'Amman', ['lights', 'outdoor', 'wedding'], 'published'],
  ['Marquee Tent 10x20 m', 4, 'zarqa-tents', 'rent', null, 420, 5, 0, 'good', 'Zarqa', ['tent', 'marquee', 'outdoor'], 'published'],
  ['Pop-up Canopy 3x3 m', 4, 'zarqa-tents', 'both', 140, 18, 40, 9, 'like-new', 'Zarqa', ['canopy', 'market'], 'published'],
  ['Patio Heater', 4, 'zarqa-tents', 'rent', null, 25, 15, 0, 'good', 'Zarqa', ['heater', 'winter', 'outdoor'], 'published'],
  ['Flower Arch - White Roses', 5, 'old-city-decor', 'rent', null, 90, 6, 0, 'like-new', 'Salt', ['arch', 'flowers', 'wedding'], 'hidden'],
  ['Centerpiece Vase Set (10)', 5, 'old-city-decor', 'both', 75, 12, 25, 5, 'new', 'Salt', ['vase', 'centerpiece'], 'published'],
  ['Red Carpet 10 m', 5, 'amman-rentals', 'rent', null, 30, 10, 0, 'good', 'Amman', ['carpet', 'entrance', 'vip'], 'published'],
  ['Porcelain Dinner Plate (50)', 6, 'levant-table', 'rent', null, 20, 40, 0, 'good', 'Amman', ['plates', 'dinner'], 'published'],
  ['Linen Tablecloth - Ivory', 6, 'levant-table', 'both', 14, 3, 120, 15, 'new', 'Amman', ['linen', 'tablecloth'], 'published'],
  ['Stainless Cutlery Set (50)', 6, 'levant-table', 'rent', null, 18, 30, 0, 'like-new', 'Amman', ['cutlery', 'dinner'], 'published'],
  ['Photo Booth Corner', 3, 'golden-hour', 'rent', null, 120, 3, 0, 'like-new', 'Amman', ['photobooth', 'party'], 'published'],
  ['Fog Machine', 2, 'petra-sound', 'rent', null, 28, 9, 0, 'fair', 'Amman', ['fog', 'dj'], 'draft'],
  ['Bar Counter - Mobile', 1, 'amman-rentals', 'rent', null, 55, 8, 0, 'good', 'Amman', ['bar', 'drinks'], 'published'],
  ['Cooling Fan Stand', 4, 'zarqa-tents', 'rent', null, 15, 30, 0, 'fair', 'Zarqa', ['fan', 'summer'], 'published'],
];

const RENTAL_RULES = {
  earlyReturnPolicies: ['no-refund', 'prorated', 'full-refund'],
  cancellation: 'Free cancellation up to 48 hours before delivery. After that the first day is charged.',
};

function buildProduct(row, index) {
  const [name, categoryNumber, key, offerType, salePrice, rentPerDay, total, sold, condition, city, tags, status] = row;
  const canRent = offerType !== 'sale';
  const slug = slugOf(name);
  return {
    ...baseOf(`demo-product-${index + 1}`, 20 - (index % 15)),
    companyId: companyId(key),
    company: companySnapshot(key),
    categoryId: categoryId('product', categoryNumber),
    name,
    description: `${name} from ${companyName(key)}. Clean, checked before every event and delivered on time.`,
    images: [picture(`${slug}-1`), picture(`${slug}-2`)],
    condition,
    specifications: [
      { label: 'Condition', value: condition },
      { label: 'Units in stock', value: String(total - sold) },
    ],
    offerType,
    ...(salePrice ? { salePrice } : {}),
    ...(canRent ? { rentPriceDaily: rentPerDay, rentPriceWeekly: Math.round(rentPerDay * 5.5) } : {}),
    currency: 'JOD',
    quantity: { total, sold },
    ...(canRent
      ? {
          rentalTerms: {
            minDays: 1,
            maxDays: 14 + (index % 3) * 7,
            depositAmount: Math.round(rentPerDay * 2),
            deliveryFee: 10 + (index % 4) * 5,
            lateFeePerDay: Math.round(rentPerDay * 1.5),
            earlyReturnPolicy: RENTAL_RULES.earlyReturnPolicies[index % 3],
            cancellationPolicy: RENTAL_RULES.cancellation,
          },
        }
      : {}),
    availability: { from: AVAILABLE_FROM, to: AVAILABLE_TO, blockedDates: index % 4 === 0 ? ['2026-12-24', '2026-12-31'] : [] },
    location: { city },
    tags,
    rating: { average: 0, count: 0 },
    status,
  };
}

// ---------------------------------------------------------------- services
// [name, kind, category number, company key, pricing model, base price, locations, status, packages]
const SERVICE_ROWS = [
  ['Full Wedding Photography', 'photography', 2, 'golden-hour', 'fixed', 450, ['Amman', 'Madaba', 'Jerash'], 'published', [['Silver', 450, ['6 hours', '300 edited photos']], ['Gold', 750, ['10 hours', '2 photographers', 'Photo album']]]],
  ['Event Video & Highlights', 'photography', 2, 'golden-hour', 'per-hour', 70, ['Amman', 'Zarqa'], 'published', [['Highlights', 300, ['3 minute film']], ['Full day', 650, ['Full film', 'Drone shots']]]],
  ['Complete Event Planning', 'planning', 1, 'cedar-planners', 'fixed', 900, ['Irbid', 'Amman', 'Jerash'], 'published', [['Day-of coordination', 900, ['Timeline', 'On-site manager']], ['Full planning', 2400, ['Budget', 'Vendors', 'On-site team']]]],
  ['Corporate Conference Management', 'planning', 1, 'cedar-planners', 'per-day', 600, ['Amman', 'Irbid'], 'published', [['Half day', 350, ['Registration desk', 'Schedule']], ['Two days', 1100, ['Speakers care', 'Registration', 'Reports']]]],
  ['Wedding Stage Decoration', 'decoration', 3, 'old-city-decor', 'fixed', 520, ['Salt', 'Amman'], 'hidden', [['Classic', 520, ['Backdrop', 'Flowers']]]],
  ['Balloon & Party Decoration', 'decoration', 3, 'cedar-planners', 'fixed', 160, ['Irbid', 'Ajloun'], 'published', [['Kids party', 160, ['Arch', 'Table setup']], ['Birthday plus', 260, ['Arch', 'Table setup', 'Entrance']]]],
  ['Sound & Light Crew', 'technical', 4, 'petra-sound', 'per-hour', 55, ['Amman', 'Zarqa', 'Madaba'], 'published', [['Two technicians', 330, ['6 hours', 'Setup and tear down']]]],
  ['Stage Build & Rigging', 'technical', 4, 'petra-sound', 'per-day', 380, ['Amman'], 'pending-review', [['Standard stage', 380, ['Build', 'Safety check']]]],
  ['Equipment Delivery Truck', 'transport', 5, 'amman-rentals', 'fixed', 45, ['Amman', 'Zarqa', 'Salt'], 'published', [['Small truck', 45, ['Up to 40 chairs']], ['Large truck', 95, ['Up to 150 chairs', 'Two helpers']]]],
  ['Guest Shuttle Buses', 'transport', 5, 'cedar-planners', 'per-person', 6, ['Irbid', 'Amman', 'Jerash'], 'draft', [['Group of 20', 120, ['Return trip']]]],
];

function buildService(row, index) {
  const [name, kind, categoryNumber, key, model, basePrice, locations, status, packageRows] = row;
  const slug = slugOf(name);
  return {
    ...baseOf(`demo-service-${index + 1}`, 18 - index),
    companyId: companyId(key),
    company: companySnapshot(key),
    categoryId: categoryId('service', categoryNumber),
    kind,
    name,
    description: `${name} by ${companyName(key)}. A friendly team that arrives early and stays until the event ends.`,
    images: [picture(`${slug}-1`), picture(`${slug}-2`)],
    pricing: { model, basePrice, currency: 'JOD' },
    packages: packageRows.map(([packageName, price, includes], packageIndex) => ({
      id: `demo-service-${index + 1}-package-${packageIndex + 1}`,
      name: packageName,
      description: `${packageName} package`,
      price,
      includes,
    })),
    scope: 'Planning call, work on the event day and a short summary afterwards.',
    coveredLocations: locations,
    availability: { from: AVAILABLE_FROM, to: AVAILABLE_TO, blockedDates: index % 3 === 0 ? ['2026-12-18', '2026-12-25'] : [] },
    rating: { average: 0, count: 0 },
    status,
  };
}

// ---------------------------------------------------------------- venues
// [name, company key, city, address, min guests, max guests, area, pricing model, price, event types, amenities, equipment, status]
const VENUE_ROWS = [
  ['Olive Garden Terrace', 'jerash-gardens', 'Jerash', 'Old Road 3', 50, 300, 900, 'per-day', 1200, ['wedding', 'engagement', 'birthday'], ['parking', 'toilets', 'bridal room', 'garden lighting'], ['chairs', 'tables'], 'published'],
  ['Ruins View Lawn', 'jerash-gardens', 'Jerash', 'Old Road 9', 30, 150, 500, 'per-day', 700, ['engagement', 'photo shoot', 'family day'], ['parking', 'toilets', 'power'], ['tables'], 'published'],
  ['Sunset Pavilion', 'jerash-gardens', 'Jerash', 'Hill Road 21', 80, 400, 1200, 'per-day', 1800, ['wedding', 'festival'], ['parking', 'stage', 'kitchen access', 'toilets'], ['stage', 'sound system'], 'published'],
  ['Grand Crystal Hall', 'dead-sea-halls', 'Madaba', 'Dead Sea Road, km 52', 150, 800, 1500, 'per-day', 3200, ['wedding', 'gala', 'conference'], ['air conditioning', 'valet parking', 'bridal suite', 'stage'], ['LED wall', 'sound system', 'chairs'], 'published'],
  ['Salt Conference Room A', 'dead-sea-halls', 'Madaba', 'Dead Sea Road, km 52', 10, 60, 90, 'per-hour', 80, ['meeting', 'workshop', 'training'], ['air conditioning', 'wifi', 'coffee corner'], ['projector', 'whiteboard'], 'published'],
  ['Panorama Ballroom', 'dead-sea-halls', 'Madaba', 'Dead Sea Road, km 54', 100, 500, 1000, 'per-day', 2500, ['wedding', 'conference', 'gala'], ['air conditioning', 'valet parking', 'wifi'], ['LED wall', 'sound system'], 'published'],
  ['Rooftop Lounge Amman', 'amman-rentals', 'Amman', 'Abdali Boulevard 14', 20, 120, 300, 'per-hour', 220, ['birthday', 'networking', 'product launch'], ['elevator', 'bar area', 'city view'], ['lounge sofas', 'sound system'], 'pending-review'],
  ['Old Barn Studio', 'cedar-planners', 'Irbid', 'University Street 41', 20, 80, 200, 'per-day', 350, ['photo shoot', 'workshop', 'pop-up'], ['parking', 'power'], ['tables'], 'draft'],
];

function buildVenue(row, index) {
  const [name, key, city, address, min, max, areaSqm, model, price, eventTypes, amenities, equipment, status] = row;
  const slug = slugOf(name);
  return {
    ...baseOf(`demo-venue-${index + 1}`, 25 - index),
    companyId: companyId(key),
    company: companySnapshot(key),
    name,
    description: `${name} in ${city}. A bright, well kept place with friendly staff and easy access for guests and suppliers.`,
    images: [picture(`${slug}-1`), picture(`${slug}-2`), picture(`${slug}-3`)],
    location: { city, address },
    capacity: { min, max },
    areaSqm,
    eventTypes,
    amenities,
    includedEquipment: equipment,
    pricing: { model, price, currency: 'JOD' },
    bookingTerms: 'A 30% deposit confirms the booking. Free date change up to 14 days before the event.',
    availability: { from: AVAILABLE_FROM, to: AVAILABLE_TO, blockedDates: index % 2 === 0 ? ['2026-12-19', '2026-12-26'] : ['2026-12-31'] },
    rating: { average: 0, count: 0 },
    status,
  };
}

// ---------------------------------------------------------------- catering
// [name, kind, category number, company key, price per person, min guests, max guests, lead hours, menu, packages, status]
const CATERING_ROWS = [
  ['Royal Mansaf Buffet', 'buffet', 1, 'levant-table', 14, 30, 500, 48, [['Mansaf', 'Lamb, rice, jameed', ['halal']], ['Mezze plates', 'Hummus, moutabal, tabbouleh', ['vegan']], ['Fresh salad', 'Seasonal vegetables', ['vegan', 'gluten-free']]], [['Classic', 14, ['Mansaf', 'Salad']], ['Premium', 22, ['Mansaf', 'Mezze', 'Dessert']]], 'published'],
  ['Mediterranean Lunch Boxes', 'meal', 1, 'levant-table', 8, 20, 300, 24, [['Grilled chicken box', 'Chicken, rice, salad', ['halal']], ['Falafel box', 'Falafel, hummus, pickles', ['vegan']]], [['Standard box', 8, ['Main', 'Drink']]], 'published'],
  ['Wedding Dessert Table', 'dessert', 2, 'sweet-dunes', 6, 40, 600, 72, [['Kunafa Nabulsia', 'Warm cheese kunafa', ['vegetarian']], ['Baklava mix', 'Pistachio and walnut', ['vegetarian']], ['Mini cakes', 'Chocolate and vanilla', ['vegetarian']]], [['Table of 6 types', 6, ['6 desserts']], ['Table of 10 types', 9, ['10 desserts', 'Display stand']]], 'published'],
  ['Arabic Coffee & Dates Station', 'coffee', 3, 'sweet-dunes', 3, 20, 800, 24, [['Arabic coffee', 'Fresh cardamom coffee', ['vegan']], ['Dates tray', 'Mixed dates', ['vegan', 'gluten-free']]], [['Welcome station', 3, ['Coffee', 'Dates']]], 'published'],
  ['Fresh Juice & Mocktail Bar', 'beverage', 3, 'sweet-dunes', 5, 30, 400, 24, [['Lemon mint', 'Fresh lemon and mint', ['vegan']], ['Berry mocktail', 'Berries and soda', ['vegan']], ['Orange juice', 'Fresh orange', ['vegan']]], [['Bar 3 drinks', 5, ['3 drinks', 'Bartender']]], 'published'],
  ['Live Shawarma & Grill Station', 'live-station', 4, 'levant-table', 11, 40, 400, 48, [['Chicken shawarma', 'Served in fresh bread', ['halal']], ['Mixed grill', 'Kofta, tawook, lamb', ['halal']]], [['One station', 11, ['Chef', 'Equipment']]], 'published'],
  ['Service Staff & Waiters', 'staff', 1, 'levant-table', 4, 20, 500, 72, [['Waiter team', 'Uniformed waiters, one per 15 guests', []]], [['Per 100 guests', 4, ['7 waiters', '1 supervisor']]], 'pending-review'],
  ['Vegan Garden Buffet', 'buffet', 1, 'levant-table', 16, 25, 200, 72, [['Stuffed vine leaves', 'Rice and herbs', ['vegan', 'gluten-free']], ['Roasted vegetables', 'Seasonal', ['vegan']]], [['Garden', 16, ['5 hot dishes', '3 salads']]], 'draft'],
];

function buildCatering(row, index) {
  const [name, kind, categoryNumber, key, pricePerPerson, minimumOrderGuests, maxGuests, leadTimeHours, menu, packageRows, status] = row;
  const slug = slugOf(name);
  return {
    ...baseOf(`demo-catering-${index + 1}`, 22 - index),
    companyId: companyId(key),
    company: companySnapshot(key),
    categoryId: categoryId('catering', categoryNumber),
    kind,
    name,
    description: `${name} by ${companyName(key)}. Prepared fresh on the day and served by a trained team.`,
    images: [picture(`${slug}-1`), picture(`${slug}-2`)],
    menu: menu.map(([itemName, description, dietaryTags]) => ({ name: itemName, description, dietaryTags })),
    pricePerPerson,
    minimumOrderGuests,
    maxGuests,
    leadTimeHours,
    packages: packageRows.map(([packageName, price, items], packageIndex) => ({
      id: `demo-catering-${index + 1}-package-${packageIndex + 1}`,
      name: packageName,
      pricePerPerson: price,
      items,
    })),
    availability: { from: AVAILABLE_FROM, to: AVAILABLE_TO, blockedDates: index % 3 === 1 ? ['2026-12-24'] : [] },
    rating: { average: 0, count: 0 },
    status,
  };
}

// ---------------------------------------------------------------- reviews
const REVIEWERS = ['Lina Haddad', 'Omar Khalil', 'Rana Saleh', 'Yousef Nasser', 'Dana Mansour', 'Khaled Odeh', 'Maya Tarawneh', 'Sami Qasem'];
// [rating, title, body]: a mix of happy and unhappy customers.
const REVIEW_TEXTS = [
  [5, 'Perfect for our wedding', 'Everything arrived on time and looked exactly like the photos. Highly recommended.'],
  [5, 'Great quality', 'Clean, in very good condition and the team was friendly and fast.'],
  [4, 'Very good', 'Good value for the price. One small delay at delivery but they called us early.'],
  [4, 'Happy with it', 'Worked well for our event. I would book again.'],
  [3, 'Okay', 'Fine overall, but a few items were not as new as I expected.'],
  [2, 'Could be better', 'The booking was easy but the setup started late.'],
];

function buildReviews(targets) {
  const reviews = [];
  targets.forEach(({ type, ids }) => {
    ids.forEach((targetId, targetIndex) => {
      const count = 2 + ((targetIndex + type.length) % 3);
      for (let number = 0; number < count; number += 1) {
        const [rating, title, body] = REVIEW_TEXTS[(targetIndex + number * 2) % REVIEW_TEXTS.length];
        reviews.push({
          ...baseOf(`demo-review-${reviews.length + 1}`, 14 - ((targetIndex + number) % 12)),
          userId: `demo-user-${(targetIndex + number) % REVIEWERS.length + 1}`,
          user: { displayName: REVIEWERS[(targetIndex + number) % REVIEWERS.length] },
          targetType: type,
          targetId,
          rating,
          title,
          body,
          images: [],
          status: 'visible',
          helpfulCount: (targetIndex * 3 + number * 5) % 17,
        });
      }
    });
  });
  return reviews;
}

// ---------------------------------------------------------------- site content (home, about, contact pages)
// [kind, key, locale, title, body, link]
const SITE_CONTENT_ROWS = [
  ['page', 'home-hero', 'en', 'Plan your event in one place', 'Rent equipment, book venues, catering and services from trusted companies in Jordan.', '/products'],
  ['page', 'home-hero', 'ar', 'خطط لمناسبتك في مكان واحد', 'استأجر المعدات واحجز القاعات والضيافة والخدمات من شركات موثوقة في الأردن.', '/products'],
  ['page', 'about-story', 'en', 'Our story', 'We started in Amman to make event planning simple: one website for equipment, venues, catering and services.', ''],
  ['page', 'about-story', 'ar', 'قصتنا', 'بدأنا في عمّان لنجعل تنظيم المناسبات سهلا: موقع واحد للمعدات والقاعات والضيافة والخدمات.', ''],
  ['page', 'about-mission', 'en', 'Our mission', 'Help every host find reliable suppliers, clear prices and on-time delivery.', ''],
  ['page', 'about-mission', 'ar', 'رسالتنا', 'نساعد كل مضيف على إيجاد موردين موثوقين وأسعار واضحة وتسليم في الوقت.', ''],
  ['page', 'contact-info', 'en', 'Contact us', 'Email: support@smart-event.example.com. Phone: +962 6 000 0000. Sunday to Thursday, 9:00 to 17:00.', ''],
  ['page', 'contact-info', 'ar', 'تواصل معنا', 'البريد: support@smart-event.example.com. الهاتف: 0000 000 6 962+. من الأحد إلى الخميس، 9:00 إلى 17:00.', ''],
  ['faq', 'faq-rent', 'en', 'How do I rent equipment?', 'Open a product, choose your dates and quantity, and send the request. The company confirms it.', ''],
  ['faq', 'faq-rent', 'ar', 'كيف أستأجر المعدات؟', 'افتح المنتج، اختر التواريخ والكمية، وأرسل الطلب. تؤكد الشركة الطلب.', ''],
  ['faq', 'faq-pay', 'en', 'How do I pay?', 'Payment is a demo: choose card, wallet or cash on delivery. No real money is taken.', ''],
  ['faq', 'faq-pay', 'ar', 'كيف أدفع؟', 'الدفع تجريبي: اختر البطاقة أو المحفظة أو الدفع عند الاستلام. لا يتم سحب أي مبلغ حقيقي.', ''],
  ['faq', 'faq-cancel', 'en', 'Can I cancel?', 'Yes. You can cancel an order while it is pending and unpaid. Rentals follow the cancellation policy of the product.', ''],
  ['faq', 'faq-cancel', 'ar', 'هل يمكنني الإلغاء؟', 'نعم. يمكنك إلغاء الطلب وهو قيد الانتظار وغير مدفوع. الإيجار يتبع سياسة الإلغاء الخاصة بالمنتج.', ''],
  ['faq', 'faq-company', 'en', 'How can my company sell here?', 'Register as a company. After an admin approves your account you can add products and services.', ''],
  ['faq', 'faq-company', 'ar', 'كيف يمكن لشركتي البيع هنا؟', 'سجّل كشركة. بعد موافقة المشرف على حسابك يمكنك إضافة المنتجات والخدمات.', ''],
  ['banner', 'banner-winter', 'en', 'Winter events', 'Heaters, tents and warm lighting for your winter event.', '/products'],
  ['offer', 'offer-wedding', 'en', 'Wedding season offer', 'Book a hall and catering together and save on delivery.', '/venues'],
];

const siteContent = SITE_CONTENT_ROWS.map(([kind, key, locale, title, body, link], index) => ({
  ...baseOf(`demo-content-${index + 1}`, 35),
  kind,
  key,
  title,
  body,
  ...(kind === 'banner' || kind === 'offer' ? { imageUrl: picture(key) } : {}),
  ...(link ? { link } : {}),
  locale,
  sortOrder: index + 1,
  isActive: true,
}));

// ---------------------------------------------------------------- event packages (the home page shows them)
// [name, company key, event type, min guests, max guests, items: [type, demo number, quantity]]
const PACKAGE_ROWS = [
  ['Small Wedding Package', 'amman-rentals', 'wedding', 50, 120, [['product', 1, 100], ['product', 2, 12], ['product', 11, 4], ['catering', 1, 100]]],
  ['Conference Day Package', 'petra-sound', 'conference', 30, 150, [['product', 7, 2], ['product', 9, 4], ['product', 5, 1], ['service', 4, 1]]],
  ['Birthday Party Package', 'cedar-planners', 'birthday', 15, 50, [['product', 10, 2], ['product', 21, 1], ['service', 6, 1], ['catering', 3, 30]]],
  ['Garden Engagement Package', 'jerash-gardens', 'engagement', 40, 150, [['venue', 2, 1], ['product', 1, 80], ['service', 1, 1], ['catering', 4, 80]]],
];

function buildPackages(products, services, venues, catering) {
  const sources = { product: products, service: services, venue: venues, catering };
  const unitPriceOf = {
    product: (row) => row.rentPriceDaily ?? row.salePrice,
    service: (row) => row.pricing.basePrice,
    venue: (row) => row.pricing.price,
    catering: (row) => row.pricePerPerson,
  };
  return PACKAGE_ROWS.map(([name, key, eventType, min, max, itemRows], index) => {
    const items = itemRows.map(([itemType, number, quantity]) => {
      const source = sources[itemType][number - 1];
      return { itemType, itemId: source.id, name: source.name, quantity, unitPrice: unitPriceOf[itemType](source) };
    });
    return {
      ...baseOf(`demo-package-${index + 1}`, 12 - index),
      companyId: companyId(key),
      company: companySnapshot(key),
      name,
      description: `${name}: everything for a ${eventType} in one order.`,
      eventType,
      guestRange: { min, max },
      items,
      totalPrice: items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0),
      currency: 'JOD',
      isAiGenerated: false,
      status: 'published',
    };
  });
}

// ---------------------------------------------------------------- put it all together
function buildDemoData() {
  const products = PRODUCT_ROWS.map(buildProduct);
  const services = SERVICE_ROWS.map(buildService);
  const venues = VENUE_ROWS.map(buildVenue);
  const catering = CATERING_ROWS.map(buildCatering);

  // Only the published records get reviews (hidden or draft records are not shown to customers).
  const publishedIds = (rows) => rows.filter((row) => row.status === 'published').map((row) => row.id);
  const reviews = buildReviews([
    { type: 'product', ids: publishedIds(products) },
    { type: 'service', ids: publishedIds(services) },
    { type: 'venue', ids: publishedIds(venues) },
    { type: 'catering', ids: publishedIds(catering) },
  ]);

  // The average rating is calculated from the reviews, so the numbers on the pages are always true.
  const targets = new Map([...products, ...services, ...venues, ...catering].map((row) => [row.id, row]));
  targets.forEach((target) => {
    const ratings = reviews.filter((review) => review.targetId === target.id).map((review) => review.rating);
    if (ratings.length > 0) target.rating = { average: average(ratings), count: ratings.length };
  });

  const companies = COMPANY_ROWS.map(([key, name, kinds, city, address, businessType, status], index) => {
    const own = (rows) => rows.filter((row) => row.companyId === companyId(key));
    const companyRatings = [...own(products), ...own(services), ...own(venues), ...own(catering)].filter((row) => row.rating.count > 0).map((row) => row.rating.average);
    return {
      ...baseOf(companyId(key), 40 - index),
      ownerUserId: `demo-owner-${index + 1}`,
      name,
      slug: slugOf(name),
      kinds,
      logoUrl: picture(`logo-${key}`),
      coverUrl: picture(`cover-${key}`),
      description: `${name} — ${businessType.toLowerCase()} in ${city}. We help you plan events that run smoothly.`,
      businessType,
      location: { city, address },
      contact: { phone: `+96279${String(1000000 + index * 111111).slice(0, 7)}`, email: `info@${slugOf(name)}.example.com` },
      gallery: [{ url: picture(`gallery-${key}-1`), caption: 'Our work' }, { url: picture(`gallery-${key}-2`), caption: 'Our team' }],
      rating: { average: companyRatings.length > 0 ? average(companyRatings) : 0, count: companyRatings.length },
      stats: { productCount: own(products).length, serviceCount: own(services).length },
      status,
      ...(status === 'approved' || status === 'suspended' ? { approvedAt: NOW } : {}),
    };
  });

  const packages = buildPackages(products, services, venues, catering);

  return { categories, companies, products, services, venues, catering, reviews, packages, siteContent };
}

// The database collection of each list. (The sample file names differ from the collection names for none of these.)
function toDatabase(demo) {
  return Object.fromEntries(Object.entries(demo).map(([collection, rows]) => [collection, asRecords(rows)]));
}

/** PATCH adds or replaces only the records we send, so existing data of other people is never deleted. */
async function writeToDatabase(databaseUrl, database) {
  const baseUrl = databaseUrl.replace(/\/+$/, '');
  for (const [collection, records] of Object.entries(database)) {
    const response = await fetch(`${baseUrl}/data/${collection}.json`, { method: 'PATCH', body: JSON.stringify(records) });
    if (!response.ok) throw new Error(`The database refused ${collection} (${response.status}). Its rules must be open for this step.`);
    console.log(`✔ ${collection}: ${Object.keys(records).length} demo records`);
  }
}

const argument = process.argv[2];
const database = toDatabase(buildDemoData());

if (argument === '--file') {
  mkdirSync('demo-data', { recursive: true });
  // One file with every demo collection. It is the content of the `data` node, so import it ON the `data` node.
  writeFileSync('demo-data/database.json', JSON.stringify(database, null, 2));
  console.log('✔ Wrote demo-data/database.json (Firebase console: open the data node, three dots, Import JSON).');
} else if (argument && argument.startsWith('https://')) {
  writeToDatabase(argument, database).catch((error) => {
    console.error(`✖ ${error.message}`);
    process.exit(1);
  });
} else {
  console.error('Usage: npm run seed:demo -- <databaseURL>   or   npm run seed:demo -- --file');
  process.exit(1);
}
