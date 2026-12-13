export type UserRole = 'customer' | 'admin';

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  mobile_number: string;
  role: UserRole;
  created_at: string;
}

export interface Address {
  id: string;
  user_id: string;
  label: string;
  full_name: string;
  mobile_number: string;
  address_line: string;
  city: string;
  state: string;
  pin_code: string;
  is_default: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image_url: string;
  display_order: number;
  is_active: boolean;
}

export interface Product {
  id: string;
  category_id: string;
  category_name?: string;
  category_slug?: string;
  name: string;
  slug: string;
  short_description: string;
  description: string;
  base_price: number;
  discount_price: number | null;
  images: string[];
  available_weights: string[];
  available_flavors: string[];
  eggless_available: boolean;
  with_egg_available: boolean;
  is_best_seller: boolean;
  is_new_arrival: boolean;
  popularity_score: number;
  rating_avg: number;
  review_count: number;
  is_active: boolean;
  created_at: string;
}

export interface CartItem {
  cartKey: string;
  product: Product;
  weight: string;
  flavor: string;
  eggPreference: 'Eggless' | 'With Egg';
  cakeMessage: string;
  deliveryDate: string;
  quantity: number;
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  discount_type: 'percentage' | 'flat';
  discount_value: number;
  min_order_amount: number;
  max_discount: number | null;
  expires_at: string | null;
  is_active: boolean;
}

export type OrderStatus =
  | 'Order Placed'
  | 'Confirmed'
  | 'Preparing'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export type PaymentStatus = 'pending' | 'awaiting_verification' | 'paid' | 'failed' | 'refunded';
export type PaymentMethod = 'COD' | 'UPI' | 'RAZORPAY';

export interface OrderItem {
  id: string;
  product_id: string;
  product_name: string;
  product_image: string;
  weight: string;
  flavor: string;
  egg_preference: string;
  cake_message: string;
  delivery_date: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface Order {
  id: string;
  order_number: string;
  user_id: string | null;
  customer_name: string;
  mobile_number: string;
  email: string;
  delivery_address: string;
  city: string;
  state: string;
  pin_code: string;
  delivery_date: string;
  delivery_slot: string;
  order_notes: string;
  subtotal: number;
  delivery_charge: number;
  discount_amount: number;
  coupon_code: string | null;
  total_amount: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  upi_reference?: string | null;
  razorpay_order_id?: string | null;
  razorpay_payment_id?: string | null;
  items: OrderItem[];
  created_at: string;
  updated_at: string;
}

export interface Review {
  id: string;
  product_id: string;
  product_name?: string;
  product_slug?: string;
  user_id: string;
  customer_name: string;
  rating: number;
  comment: string;
  is_approved: boolean;
  created_at: string;
}

export interface CustomCakeRequest {
  id: string;
  user_id: string | null;
  customer_name: string;
  mobile_number: string;
  email: string;
  cake_shape: string;
  flavor: string;
  weight: string;
  frosting_color: string;
  cake_message: string;
  reference_image_url: string | null;
  delivery_date: string;
  special_instructions: string;
  status: 'New' | 'Quoted' | 'Confirmed' | 'Completed' | 'Cancelled';
  created_at: string;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  badge_text: string;
  cta_text: string;
  cta_link: string;
  image_url: string;
  is_active: boolean;
  display_order: number;
}

export interface StoreSettings {
  store_name: string;
  tagline: string;
  announcement_text: string;
  whatsapp_number: string;
  support_phone: string;
  support_email: string;
  store_address: string;
  upi_id: string;
  instagram_handle: string;
  free_delivery_threshold: number;
  delivery_charge: number;
  payment_gateway_enabled: boolean;
  gateway_configured?: boolean;
  razorpay_key_id?: string;
}

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  created_at: string;
}

export const WEIGHT_MULTIPLIERS: Record<string, number> = {
  '0.5 KG': 1,
  '1 KG': 1.85,
  '1.5 KG': 2.65,
  '2 KG': 3.4,
};

export function calculateWeightPrice(baseAmount: number, weight: string): number {
  const multiplier = WEIGHT_MULTIPLIERS[weight] ?? 1;
  return Math.round(baseAmount * multiplier);
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getTomorrowDateString(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
}
