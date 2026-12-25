export type Language = 'en' | 'hi';

export interface Category {
  id: string;
  slug: string;
  nameEn: string;
  nameHi: string;
  descriptionEn: string;
  descriptionHi: string;
  displayOrder: number;
  productCount?: number;
}

export interface ProductPreview {
  id: string;
  url: string;
  alt: string;
  isPrimary: boolean;
}

export interface ProductFileMeta {
  id: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
  version: string;
  checksumSha256: string;
  // Note: storageKey is strictly server-side and never sent to clients.
}

export interface Product {
  id: string;
  slug: string;
  categoryId: string;
  title: string;
  titleHi: string;
  subtitle: string;
  description: string;
  descriptionHi: string;
  priceInr: number;
  compareAtPriceInr?: number | null;
  isFree: boolean;
  isBundle: boolean;
  isFeatured: boolean;
  isNewArrival: boolean;
  isPublished: boolean;
  collectionKey?: string | null;
  coverTheme: 'navy' | 'electric' | 'slate' | 'ice';
  fileFormat: string;
  fileSizeLabel: string;
  compatibility: string;
  licenseType: string;
  licenseSummary: string;
  features: string[];
  whatsIncluded: string[];
  downloadLimit: number;
  salesCount: number;
  previews: ProductPreview[];
  files?: ProductFileMeta[];
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  productId: string;
  productTitle?: string;
  userId: string;
  orderId: string;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  isVerifiedPurchase: boolean;
  createdAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderInr: number;
  maxUses: number | null;
  usedCount: number;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
}

export interface OrderItem {
  id: string;
  productId: string;
  productTitle: string;
  unitPriceInr: number;
  quantity: number;
  licenseType: string;
  downloadsUsed: number;
  downloadLimit: number;
  fileFormat: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string | null;
  customerEmail: string;
  customerName: string;
  subtotalInr: number;
  discountInr: number;
  taxInr: number;
  totalInr: number;
  currency: 'INR';
  couponCode: string | null;
  status: 'pending' | 'paid' | 'failed' | 'refunded';
  paymentMode: 'test' | 'live' | 'free';
  gatewayOrderId: string | null;
  gatewayPaymentId: string | null;
  signatureVerified: boolean;
  items: OrderItem[];
  paidAt: string | null;
  createdAt: string;
}

export interface DownloadLog {
  id: string;
  orderId: string | null;
  productId: string;
  productTitle: string;
  fileName: string;
  userId: string | null;
  customerEmail: string;
  downloadedAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  country: string;
  preferredLanguage: Language;
  role: 'customer' | 'admin' | 'super_admin';
  createdAt: string;
}

export interface SiteSettings {
  heroEyebrow: string;
  heroTitleEn: string;
  heroTitleHi: string;
  heroSubtitleEn: string;
  heroSubtitleHi: string;
  announcementBar: string;
  supportEmail: string;
  gstPercentage: number;
  featuredCollectionTitle: string;
  featuredCollectionDescription: string;
}

export interface AuditLog {
  id: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt: string;
}

export interface AnalyticsSummary {
  totalRevenueInr: number;
  paidOrdersCount: number;
  pendingOrdersCount: number;
  totalCustomersCount: number;
  totalDownloadsCount: number;
  totalProductsCount: number;
  freeProductsCount: number;
  topSellingProducts: Array<{
    productId: string;
    title: string;
    salesCount: number;
    revenueInr: number;
  }>;
  revenueByCategory: Array<{
    categoryId: string;
    categoryName: string;
    revenueInr: number;
    unitsSold: number;
  }>;
}

export interface CartItem {
  productId: string;
  quantity: number;
}
