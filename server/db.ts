import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  Address,
  Banner,
  Category,
  ContactInquiry,
  Coupon,
  CustomCakeRequest,
  Order,
  Product,
  Review,
  StoreSettings,
  UserProfile,
} from '../src/types/store';

export interface StoredUser extends UserProfile {
  password_hash: string;
}

export interface StoreDatabase {
  users: StoredUser[];
  addresses: Address[];
  wishlists: Record<string, string[]>;
  categories: Category[];
  products: Product[];
  coupons: Coupon[];
  orders: Order[];
  reviews: Review[];
  custom_cake_requests: CustomCakeRequest[];
  banners: Banner[];
  store_settings: StoreSettings;
  contact_inquiries: ContactInquiry[];
  admin_passcode_hash: string | null;
}

const IS_SERVERLESS = Boolean(
  process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.LAMBDA_TASK_ROOT
);
const DATA_DIR = IS_SERVERLESS
  ? path.resolve('/tmp', 'lelo-ji-cake')
  : path.resolve(process.cwd(), 'data');
export const UPLOAD_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_FILE = path.resolve(DATA_DIR, 'store.json');

const IMG_HERO_CHOCOLATE = '/src/assets/images/hero_chocolate_truffle_1796890470672.jpg';
const IMG_RED_VELVET = '/src/assets/images/cake_red_velvet_1796890471547.jpg';
const IMG_BIRTHDAY_PASTEL = '/src/assets/images/cake_birthday_pastel_1796890469638.jpg';
const IMG_BLACK_FOREST = '/src/assets/images/cake_black_forest_1796890471547.jpg';
const IMG_WEDDING_FLORAL = '/src/assets/images/cake_wedding_floral_1796890471094.jpg';
const IMG_CUPCAKES_PINEAPPLE = '/src/assets/images/cake_cupcakes_pineapple_1796890473698.jpg';

export function hashSecret(value: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(value, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecret(value: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = crypto.scryptSync(value, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function buildSeedDatabase(): StoreDatabase {
  const now = new Date().toISOString();

  const categories: Category[] = [
    {
      id: 'cat-birthday',
      name: 'Birthday Cakes',
      slug: 'birthday-cakes',
      description: 'Joyful layered and celebration birthday cakes finished with custom wishes.',
      image_url: IMG_BIRTHDAY_PASTEL,
      display_order: 1,
      is_active: true,
    },
    {
      id: 'cat-chocolate',
      name: 'Chocolate Cakes',
      slug: 'chocolate-cakes',
      description: 'Rich Belgian couverture ganache, fudge, and dark truffle indulgence.',
      image_url: IMG_HERO_CHOCOLATE,
      display_order: 2,
      is_active: true,
    },
    {
      id: 'cat-black-forest',
      name: 'Black Forest',
      slug: 'black-forest',
      description: 'Classic chocolate sponge layered with whipped dairy cream and cherries.',
      image_url: IMG_BLACK_FOREST,
      display_order: 3,
      is_active: true,
    },
    {
      id: 'cat-red-velvet',
      name: 'Red Velvet',
      slug: 'red-velvet',
      description: 'Crimson cocoa sponge finished with silky cream cheese frosting.',
      image_url: IMG_RED_VELVET,
      display_order: 4,
      is_active: true,
    },
    {
      id: 'cat-pineapple',
      name: 'Pineapple Cakes',
      slug: 'pineapple-cakes',
      description: 'Light Madagascar vanilla sponge infused with caramelized pineapple.',
      image_url: IMG_CUPCAKES_PINEAPPLE,
      display_order: 5,
      is_active: true,
    },
    {
      id: 'cat-wedding',
      name: 'Wedding Cakes',
      slug: 'wedding-cakes',
      description: 'Bespoke multi-tier floral and pearl centerpieces for receptions.',
      image_url: IMG_WEDDING_FLORAL,
      display_order: 6,
      is_active: true,
    },
    {
      id: 'cat-photo',
      name: 'Photo Cakes',
      slug: 'photo-cakes',
      description: 'Edible high-definition photo prints on luscious whipped cream cakes.',
      image_url: IMG_BIRTHDAY_PASTEL,
      display_order: 7,
      is_active: true,
    },
    {
      id: 'cat-designer',
      name: 'Designer Cakes',
      slug: 'designer-cakes',
      description: 'Handcrafted fondant and buttercream couture celebration pieces.',
      image_url: IMG_WEDDING_FLORAL,
      display_order: 8,
      is_active: true,
    },
    {
      id: 'cat-cupcakes',
      name: 'Cupcakes',
      slug: 'cupcakes',
      description: 'Artisan swirled cupcake gift boxes baked fresh every morning.',
      image_url: IMG_CUPCAKES_PINEAPPLE,
      display_order: 9,
      is_active: true,
    },
    {
      id: 'cat-anniversary',
      name: 'Anniversary Cakes',
      slug: 'anniversary-cakes',
      description: 'Romantic rose, pearl, and gold-leaf milestone cakes.',
      image_url: IMG_RED_VELVET,
      display_order: 10,
      is_active: true,
    },
  ];

  const products: Product[] = [
    {
      id: 'prod-belgian-truffle',
      category_id: 'cat-chocolate',
      name: 'Royal Belgian Chocolate Truffle',
      slug: 'royal-belgian-chocolate-truffle',
      short_description: 'Silky 54% dark Belgian chocolate ganache over moist cocoa sponge.',
      description:
        'Crafted with imported Belgian dark couverture chocolate and Dutch-processed cocoa, our signature truffle cake melts effortlessly on the palate. Finished with glossy ganache drip and edible 24k gold leaf.',
      base_price: 799,
      discount_price: 649,
      images: [IMG_HERO_CHOCOLATE, IMG_BLACK_FOREST],
      available_weights: ['0.5 KG', '1 KG', '1.5 KG', '2 KG'],
      available_flavors: ['Belgian Dark Truffle', 'Milk Chocolate', 'Hazelnut Chocolate'],
      eggless_available: true,
      with_egg_available: true,
      is_best_seller: true,
      is_new_arrival: false,
      popularity_score: 98,
      rating_avg: 0,
      review_count: 0,
      is_active: true,
      created_at: now,
    },
    {
      id: 'prod-red-velvet-rose',
      category_id: 'cat-red-velvet',
      name: 'Velvet Rose Cream Cheese Cake',
      slug: 'velvet-rose-cream-cheese-cake',
      short_description: 'Crimson cocoa sponge layered with whipped Madagascar vanilla cream cheese.',
      description:
        'Our velvety Red Velvet cake balances subtle cocoa notes with tangy, cloud-light cream cheese rosettes and dried culinary rose buds. A timeless favorite for anniversaries and intimate celebrations.',
      base_price: 899,
      discount_price: 749,
      images: [IMG_RED_VELVET, IMG_WEDDING_FLORAL],
      available_weights: ['0.5 KG', '1 KG', '1.5 KG', '2 KG'],
      available_flavors: ['Classic Red Velvet', 'Strawberry Velvet'],
      eggless_available: true,
      with_egg_available: true,
      is_best_seller: true,
      is_new_arrival: false,
      popularity_score: 94,
      rating_avg: 0,
      review_count: 0,
      is_active: true,
      created_at: now,
    },
    {
      id: 'prod-pastel-birthday',
      category_id: 'cat-birthday',
      name: 'Blush Berry Celebration Birthday Cake',
      slug: 'blush-berry-celebration-birthday-cake',
      short_description: 'Pastel blush buttercream sponge topped with fresh strawberries and gold pearls.',
      description:
        'Baked to turn every birthday wish into a cherished memory. Features triple-layered Madagascar vanilla sponge, strawberry compote filling, and hand-piped pastel blush buttercream.',
      base_price: 849,
      discount_price: 699,
      images: [IMG_BIRTHDAY_PASTEL, IMG_CUPCAKES_PINEAPPLE],
      available_weights: ['0.5 KG', '1 KG', '1.5 KG', '2 KG'],
      available_flavors: ['Vanilla Strawberry', 'Butterscotch Crunch', 'Raspberry Cream'],
      eggless_available: true,
      with_egg_available: true,
      is_best_seller: true,
      is_new_arrival: true,
      popularity_score: 92,
      rating_avg: 0,
      review_count: 0,
      is_active: true,
      created_at: now,
    },
    {
      id: 'prod-midnight-black-forest',
      category_id: 'cat-black-forest',
      name: 'Classic Midnight Black Forest',
      slug: 'classic-midnight-black-forest',
      short_description: 'Airy chocolate sponge layered with whipped cream, cherries, and chocolate curls.',
      description:
        'An iconic patisserie classic elevated with fresh whipped dairy cream, juicy sweet dark cherries, and generous hand-shaved dark chocolate ribbons around the crown.',
      base_price: 699,
      discount_price: 579,
      images: [IMG_BLACK_FOREST, IMG_HERO_CHOCOLATE],
      available_weights: ['0.5 KG', '1 KG', '1.5 KG', '2 KG'],
      available_flavors: ['Classic Black Forest', 'Extra Cherry Truffle'],
      eggless_available: true,
      with_egg_available: true,
      is_best_seller: true,
      is_new_arrival: false,
      popularity_score: 89,
      rating_avg: 0,
      review_count: 0,
      is_active: true,
      created_at: now,
    },
    {
      id: 'prod-ivory-wedding',
      category_id: 'cat-wedding',
      name: 'Ivory Pearl Two-Tier Wedding Cake',
      slug: 'ivory-pearl-two-tier-wedding-cake',
      short_description: 'Bespoke floral elegance crafted for engagements and grand receptions.',
      description:
        'Hand-sculpted ivory buttercream finish adorned with delicate sugar pearls and blush sugar roses. Available in custom flavor tiers to suit unforgettable wedding receptions.',
      base_price: 2499,
      discount_price: 2199,
      images: [IMG_WEDDING_FLORAL, IMG_RED_VELVET],
      available_weights: ['1 KG', '1.5 KG', '2 KG'],
      available_flavors: ['Belgian Chocolate', 'Vanilla Raspberry', 'Red Velvet'],
      eggless_available: true,
      with_egg_available: true,
      is_best_seller: false,
      is_new_arrival: true,
      popularity_score: 86,
      rating_avg: 0,
      review_count: 0,
      is_active: true,
      created_at: now,
    },
    {
      id: 'prod-cupcake-box',
      category_id: 'cat-cupcakes',
      name: 'Assorted Luxury Cupcake Box',
      slug: 'assorted-luxury-cupcake-box',
      short_description: 'Artisan gourmet cupcakes in Belgian Chocolate, Red Velvet, and Pineapple Vanilla.',
      description:
        'Hand-piped every morning with Belgian chocolate swirls, berry cream cheese frosting, and caramelized tropical pineapple cream. Presented in an ivory ribbon patisserie box.',
      base_price: 599,
      discount_price: 499,
      images: [IMG_CUPCAKES_PINEAPPLE, IMG_BIRTHDAY_PASTEL],
      available_weights: ['0.5 KG', '1 KG'],
      available_flavors: ['Assorted Trio', 'All Chocolate', 'All Red Velvet'],
      eggless_available: true,
      with_egg_available: true,
      is_best_seller: true,
      is_new_arrival: false,
      popularity_score: 88,
      rating_avg: 0,
      review_count: 0,
      is_active: true,
      created_at: now,
    },
    {
      id: 'prod-tropical-pineapple',
      category_id: 'cat-pineapple',
      name: 'Tropical Sunshine Pineapple Cake',
      slug: 'tropical-sunshine-pineapple-cake',
      short_description: 'Refreshing caramelized pineapple chunks folded into light whipped cream.',
      description:
        'Delicate vanilla sponge infused with golden pineapple nectar and layered with fresh dairy cream and toasted almond slivers. Light, bright, and loved across all generations.',
      base_price: 649,
      discount_price: 549,
      images: [IMG_CUPCAKES_PINEAPPLE, IMG_BIRTHDAY_PASTEL],
      available_weights: ['0.5 KG', '1 KG', '1.5 KG', '2 KG'],
      available_flavors: ['Classic Pineapple', 'Pineapple Almond'],
      eggless_available: true,
      with_egg_available: true,
      is_best_seller: false,
      is_new_arrival: true,
      popularity_score: 83,
      rating_avg: 0,
      review_count: 0,
      is_active: true,
      created_at: now,
    },
    {
      id: 'prod-designer-couture',
      category_id: 'cat-designer',
      name: 'Blush Rose Couture Designer Cake',
      slug: 'blush-rose-couture-designer-cake',
      short_description: 'Hand-piped pastel buttercream couture cake with botanical sugar florals.',
      description:
        'A true centerpiece crafted by our senior patissiers with multi-layered sponge, subtle citrus-berry reduction, and sculptural blush sugar roses.',
      base_price: 1299,
      discount_price: 1099,
      images: [IMG_WEDDING_FLORAL, IMG_BIRTHDAY_PASTEL],
      available_weights: ['0.5 KG', '1 KG', '1.5 KG', '2 KG'],
      available_flavors: ['Hazelnut Praline', 'Red Velvet', 'Belgian Truffle'],
      eggless_available: true,
      with_egg_available: true,
      is_best_seller: true,
      is_new_arrival: true,
      popularity_score: 90,
      rating_avg: 0,
      review_count: 0,
      is_active: true,
      created_at: now,
    },
    {
      id: 'prod-anniversary-rose',
      category_id: 'cat-anniversary',
      name: 'Sweetheart Anniversary Velvet Cake',
      slug: 'sweetheart-anniversary-velvet-cake',
      short_description: 'Romantic rose-adorned layer cake crafted for milestones and anniversaries.',
      description:
        'Celebrate another joyful year together with velvety crimson sponge, cream cheese rosettes, and complimentary gold calligraphy message on top.',
      base_price: 949,
      discount_price: 799,
      images: [IMG_RED_VELVET, IMG_BIRTHDAY_PASTEL],
      available_weights: ['0.5 KG', '1 KG', '1.5 KG', '2 KG'],
      available_flavors: ['Red Velvet', 'Belgian Chocolate', 'Strawberry Cream'],
      eggless_available: true,
      with_egg_available: true,
      is_best_seller: false,
      is_new_arrival: false,
      popularity_score: 85,
      rating_avg: 0,
      review_count: 0,
      is_active: true,
      created_at: now,
    },
    {
      id: 'prod-photo-memory',
      category_id: 'cat-photo',
      name: 'Signature Edible Photo Memory Cake',
      slug: 'signature-edible-photo-memory-cake',
      short_description: 'High-resolution edible print cake customized with your favorite celebration photo.',
      description:
        'Turn a cherished photograph into an unforgettable edible centerpiece. Printed with food-grade European edible inks on smooth whipped cream and moist sponge.',
      base_price: 999,
      discount_price: 849,
      images: [IMG_BIRTHDAY_PASTEL, IMG_HERO_CHOCOLATE],
      available_weights: ['0.5 KG', '1 KG', '1.5 KG', '2 KG'],
      available_flavors: ['Pineapple', 'Chocolate Truffle', 'Vanilla Strawberry'],
      eggless_available: true,
      with_egg_available: true,
      is_best_seller: false,
      is_new_arrival: true,
      popularity_score: 82,
      rating_avg: 0,
      review_count: 0,
      is_active: true,
      created_at: now,
    },
  ];

  const coupons: Coupon[] = [
    {
      id: 'coup-mithaas10',
      code: 'MITHAAS10',
      description: '10% off on celebration orders above ₹799 (up to ₹300)',
      discount_type: 'percentage',
      discount_value: 10,
      min_order_amount: 799,
      max_discount: 300,
      expires_at: null,
      is_active: true,
    },
    {
      id: 'coup-sweet150',
      code: 'SWEET150',
      description: 'Flat ₹150 off on orders above ₹1,499',
      discount_type: 'flat',
      discount_value: 150,
      min_order_amount: 1499,
      max_discount: null,
      expires_at: null,
      is_active: true,
    },
  ];

  const banners: Banner[] = [
    {
      id: 'ban-festival',
      title: 'Festival Sweetness Offer',
      subtitle: 'Enjoy 10% off freshly baked truffle & designer cakes with code MITHAAS10.',
      badge_text: 'Seasonal Offer',
      cta_text: 'Shop Cakes',
      cta_link: '/shop',
      image_url: IMG_HERO_CHOCOLATE,
      is_active: true,
      display_order: 1,
    },
    {
      id: 'ban-custom',
      title: 'Bespoke Wedding & Theme Cakes',
      subtitle: 'Choose your shape, flavour, frosting colour, and upload inspiration photos.',
      badge_text: 'Custom Studio',
      cta_text: 'Design Your Cake',
      cta_link: '/custom-cake',
      image_url: IMG_WEDDING_FLORAL,
      is_active: true,
      display_order: 2,
    },
  ];

  // Store contact details intentionally start empty so no business contact info is hardcoded
  const store_settings: StoreSettings = {
    store_name: 'LELO JI CAKE',
    tagline: 'Har Celebration Mein Mithaas!',
    announcement_text: 'Free delivery on orders above ₹999 · Freshly baked daily · Code MITHAAS10 for 10% off',
    whatsapp_number: '',
    support_phone: '',
    support_email: '',
    store_address: '',
    upi_id: '',
    instagram_handle: '',
    free_delivery_threshold: 999,
    delivery_charge: 79,
    payment_gateway_enabled: false,
  };

  return {
    users: [],
    addresses: [],
    wishlists: {},
    categories,
    products,
    coupons,
    orders: [],
    reviews: [],
    custom_cake_requests: [],
    banners,
    store_settings,
    contact_inquiries: [],
    admin_passcode_hash: null,
  };
}

function ensureDirectories() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

export function readDB(): StoreDatabase {
  ensureDirectories();
  if (!fs.existsSync(DB_FILE)) {
    const seed = buildSeedDatabase();
    writeDB(seed);
    return seed;
  }
  const raw = fs.readFileSync(DB_FILE, 'utf8');
  return JSON.parse(raw) as StoreDatabase;
}

export function writeDB(db: StoreDatabase): void {
  ensureDirectories();
  const tmpPath = path.resolve(DATA_DIR, `store.tmp.${process.pid}.json`);
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_FILE);
}
