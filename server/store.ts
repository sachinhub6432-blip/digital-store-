import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  AnalyticsSummary,
  AuditLog,
  Category,
  Coupon,
  DownloadLog,
  Order,
  Product,
  Review,
  SiteSettings,
  UserProfile,
} from '../src/shared/types.ts';
import {
  INITIAL_CATEGORIES,
  INITIAL_COUPONS,
  INITIAL_SITE_SETTINGS,
  buildInitialProducts,
  type StoredProduct,
} from './seedData.ts';

const IS_SERVERLESS = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME);
const RUNTIME_BASE_DIR = IS_SERVERLESS
  ? path.resolve('/tmp', 'abhiman-digital-store')
  : process.cwd();

export const DATA_DIR = path.resolve(RUNTIME_BASE_DIR, 'data');
export const STORE_PATH = path.join(DATA_DIR, 'store.json');
export const PRIVATE_FILES_DIR = path.resolve(RUNTIME_BASE_DIR, 'storage', 'private_files');
export const PUBLIC_PREVIEWS_DIR = path.resolve(RUNTIME_BASE_DIR, 'storage', 'public_previews');

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

export interface StoredAdminCredential {
  email: string;
  displayName: string;
  passwordHash: string;
  claimedAt: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  language: 'en' | 'hi';
  createdAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'open' | 'replied' | 'closed';
  createdAt: string;
}

export interface StoreDatabase {
  users: StoredUser[];
  adminCredential: StoredAdminCredential | null;
  categories: Category[];
  products: StoredProduct[];
  orders: Order[];
  downloads: DownloadLog[];
  coupons: Coupon[];
  reviews: Review[];
  siteSettings: SiteSettings;
  auditLogs: AuditLog[];
  newsletter: NewsletterSubscriber[];
  contacts: ContactMessage[];
  orderSequence: number;
}

let memoryDb: StoreDatabase | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function ensureDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(PRIVATE_FILES_DIR, { recursive: true });
  fs.mkdirSync(PUBLIC_PREVIEWS_DIR, { recursive: true });
}

function createFreshDatabase(): StoreDatabase {
  ensureDirs();
  return {
    users: [], // Zero fake customer accounts
    adminCredential: null, // Claimed once via first-run setup or overridden by ADMIN_PASSCODE env
    categories: INITIAL_CATEGORIES,
    products: buildInitialProducts(PRIVATE_FILES_DIR),
    orders: [], // Zero fake orders
    downloads: [], // Zero fake downloads
    coupons: INITIAL_COUPONS,
    reviews: [], // Zero fake reviews
    siteSettings: INITIAL_SITE_SETTINGS,
    auditLogs: [],
    newsletter: [],
    contacts: [],
    orderSequence: 1001,
  };
}

export function getDb(): StoreDatabase {
  if (memoryDb) return memoryDb;
  ensureDirs();
  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as StoreDatabase;
      // Ensure private starter files exist if container storage was reset partially
      buildInitialProducts(PRIVATE_FILES_DIR);
      memoryDb = parsed;
      return memoryDb;
    } catch (error) {
      console.error('Failed to read existing store file, initializing clean state:', error);
    }
  }
  memoryDb = createFreshDatabase();
  fs.writeFileSync(STORE_PATH, JSON.stringify(memoryDb, null, 2), 'utf8');
  return memoryDb;
}

export function persistDb(): Promise<void> {
  const db = getDb();
  const snapshot = JSON.stringify(db, null, 2);
  writeQueue = writeQueue.then(async () => {
    ensureDirs();
    const tmpPath = `${STORE_PATH}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    await fs.promises.writeFile(tmpPath, snapshot, 'utf8');
    await fs.promises.rename(tmpPath, STORE_PATH);
  });
  return writeQueue;
}

export function sanitizeProductForClient(product: StoredProduct, includeFiles = false): Product {
  const base: Product = {
    id: product.id,
    slug: product.slug,
    categoryId: product.categoryId,
    title: product.title,
    titleHi: product.titleHi,
    subtitle: product.subtitle,
    description: product.description,
    descriptionHi: product.descriptionHi,
    priceInr: product.priceInr,
    compareAtPriceInr: product.compareAtPriceInr ?? null,
    isFree: product.isFree,
    isBundle: product.isBundle,
    isFeatured: product.isFeatured,
    isNewArrival: product.isNewArrival,
    isPublished: product.isPublished,
    collectionKey: product.collectionKey ?? null,
    coverTheme: product.coverTheme,
    fileFormat: product.fileFormat,
    fileSizeLabel: product.fileSizeLabel,
    compatibility: product.compatibility,
    licenseType: product.licenseType,
    licenseSummary: product.licenseSummary,
    features: product.features,
    whatsIncluded: product.whatsIncluded,
    downloadLimit: product.downloadLimit,
    salesCount: product.salesCount,
    previews: product.previews,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };

  if (includeFiles) {
    base.files = product.files.map((f) => ({
      id: f.id,
      fileName: f.fileName,
      mimeType: f.mimeType,
      byteSize: f.byteSize,
      version: f.version,
      checksumSha256: f.checksumSha256,
    }));
  }

  return base;
}

export function sanitizeUserForClient(user: StoredUser): UserProfile {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    country: user.country,
    preferredLanguage: user.preferredLanguage,
    role: user.role,
    createdAt: user.createdAt,
  };
}

export function recordAuditLog(
  actorEmail: string,
  action: string,
  targetType: string,
  targetId: string,
  summary: string,
): void {
  const db = getDb();
  db.auditLogs.unshift({
    id: `aud-${crypto.randomUUID()}`,
    actorEmail,
    action,
    targetType,
    targetId,
    summary,
    createdAt: new Date().toISOString(),
  });
  if (db.auditLogs.length > 300) {
    db.auditLogs = db.auditLogs.slice(0, 300);
  }
}

export function computeAnalyticsSummary(): AnalyticsSummary {
  const db = getDb();
  const paidOrders = db.orders.filter((o) => o.status === 'paid');
  const pendingOrders = db.orders.filter((o) => o.status === 'pending');

  const productStats = new Map<string, { title: string; salesCount: number; revenueInr: number }>();
  const categoryStats = new Map<string, { name: string; revenueInr: number; unitsSold: number }>();

  for (const cat of db.categories) {
    categoryStats.set(cat.id, { name: cat.nameEn, revenueInr: 0, unitsSold: 0 });
  }

  for (const order of paidOrders) {
    for (const item of order.items) {
      const existing = productStats.get(item.productId) || {
        title: item.productTitle,
        salesCount: 0,
        revenueInr: 0,
      };
      existing.salesCount += item.quantity;
      existing.revenueInr += item.unitPriceInr * item.quantity;
      productStats.set(item.productId, existing);

      const prod = db.products.find((p) => p.id === item.productId);
      if (prod) {
        const catBucket = categoryStats.get(prod.categoryId) || {
          name: 'Other',
          revenueInr: 0,
          unitsSold: 0,
        };
        catBucket.unitsSold += item.quantity;
        catBucket.revenueInr += item.unitPriceInr * item.quantity;
        categoryStats.set(prod.categoryId, catBucket);
      }
    }
  }

  const totalRevenueInr = paidOrders.reduce((sum, o) => sum + o.totalInr, 0);

  return {
    totalRevenueInr,
    paidOrdersCount: paidOrders.length,
    pendingOrdersCount: pendingOrders.length,
    totalCustomersCount: db.users.filter((u) => u.role === 'customer').length,
    totalDownloadsCount: db.downloads.length,
    totalProductsCount: db.products.length,
    freeProductsCount: db.products.filter((p) => p.isFree).length,
    topSellingProducts: Array.from(productStats.entries())
      .map(([productId, data]) => ({ productId, ...data }))
      .sort((a, b) => b.salesCount - a.salesCount || b.revenueInr - a.revenueInr)
      .slice(0, 6),
    revenueByCategory: Array.from(categoryStats.entries())
      .map(([categoryId, data]) => ({
        categoryId,
        categoryName: data.name,
        revenueInr: data.revenueInr,
        unitsSold: data.unitsSold,
      }))
      .sort((a, b) => b.revenueInr - a.revenueInr),
  };
}
