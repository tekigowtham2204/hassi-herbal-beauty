export type ServiceCategory = 'combos' | 'facials' | 'brows_wax' | 'hair' | 'bridal';
export type ProductCategory = 'Skincare' | 'Haircare' | 'Bridal Kit';
export type FulfillmentMethod = 'salon_pickup' | 'local_cod' | 'whatsapp_upi';
export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';
export type OrderStatus = 'pending' | 'confirmed' | 'ready_for_pickup' | 'delivered' | 'cancelled';

export interface SalonConfig {
  salonName: string;
  brandMark: string;
  tagline: string;
  city: string;
  addressLine: string;
  serviceAreas: string;
  phoneDisplay: string;
  whatsappNumber: string;
  hoursDisplay: string;
  offerHeadline: string;
  offerCode: string;
  pickupPerkText: string;
  founderNote: string;
  updatedAt?: string;
}

export interface ServiceItem {
  id: string;
  title: string;
  category: ServiceCategory;
  subType: string;
  description: string;
  skinHairTag: string;
  durationMinutes: number;
  priceInr: number;
  originalPriceInr: number;
  isFeatured: boolean;
  isActive: boolean;
  concernKey: string;
}

export interface ProductItem {
  id: string;
  name: string;
  category: ProductCategory;
  tagline: string;
  description: string;
  ingredients: string;
  volumeLabel: string;
  priceInr: number;
  mrpInr: number;
  inStock: boolean;
  isActive?: boolean;
  badge: string;
  imageUrl: string;
  concernKey: string;
}

export interface FaqItem {
  id: string;
  cluster?: string;
  question: string;
  answer: string;
}

export interface BagLineItem {
  product: ProductItem;
  quantity: number;
}

export interface BookingRecord {
  id: string;
  customerName: string;
  customerPhone: string;
  serviceIds: string[];
  serviceSummary: string;
  preferredDate: string;
  preferredSlot: string;
  subtotalInr: number;
  discountInr: number;
  totalAmountInr: number;
  totalDurationMin: number;
  couponCode: string;
  notes: string;
  status: BookingStatus;
  createdAt: string;
  updatedAt: string;
}

export interface OrderRecord {
  id: string;
  customerName: string;
  customerPhone: string;
  fulfillmentMethod: FulfillmentMethod;
  deliveryAddress: string;
  freeThreadingPerk: boolean;
  items: { productId: string; name: string; priceInr: number; quantity: number }[];
  itemsSummary: string;
  itemCount: number;
  subtotalInr: number;
  deliveryFeeInr: number;
  totalAmountInr: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
}

export interface OwnerStats {
  totalBookings: number;
  pendingBookings: number;
  todayBookings?: number;
  totalOrders: number;
  pendingOrders: number;
  servicesRevenueInr?: number;
  ordersRevenueInr?: number;
  estimatedRevenueInr: number;
}

export interface CustomerProfile {
  phone: string;
  phoneDisplay?: string;
  name: string;
  defaultAddress: string;
  skinHairNotes?: string;
  visitCount: number;
  orderCount: number;
  totalSpentInr?: number;
  lastServiceIds: string[];
  lastVisitAt: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CatalogResponse {
  salonConfig: SalonConfig;
  services: ServiceItem[];
  products: ProductItem[];
  faqs: FaqItem[];
}
