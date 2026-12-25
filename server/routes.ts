import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express, { type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import {
  createRateLimiter,
  getPaymentMode,
  hashPassword,
  isSafeHttpOrRelativeUrl,
  resolveSafeFilePath,
  safeCompareStrings,
  sanitizeFileName,
  signDownloadToken,
  signSessionToken,
  signWebhookBody,
  verifyDownloadToken,
  verifyPassword,
  verifySessionToken,
  verifyWebhookSignature,
  type SessionPayload,
} from './security.ts';
import {
  PRIVATE_FILES_DIR,
  PUBLIC_PREVIEWS_DIR,
  computeAnalyticsSummary,
  getDb,
  persistDb,
  recordAuditLog,
  sanitizeProductForClient,
  sanitizeUserForClient,
} from './store.ts';
import type { Order, OrderItem } from '../src/shared/types.ts';

interface AuthedRequest extends Request {
  session?: SessionPayload;
  rawBody?: Buffer;
}

const authLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 40, keyPrefix: 'auth' });
const apiLimiter = createRateLimiter({ windowMs: 60 * 1000, maxRequests: 180, keyPrefix: 'api' });
const formLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, maxRequests: 20, keyPrefix: 'form' });

const ALLOWED_DIGITAL_EXTS = new Set([
  '.pdf', '.zip', '.md', '.txt', '.csv', '.json', '.xlsx', '.xls', '.pptx', '.ppt', '.docx', '.doc', '.html',
]);
const ALLOWED_PREVIEW_EXTS = new Map<string, string>([
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
]);

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    return;
  }
  req.session = session;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({ error: 'Administrator sign-in required.' });
    return;
  }
  const session = verifySessionToken(token);
  if (!session || (session.role !== 'admin' && session.role !== 'super_admin')) {
    res.status(403).json({ error: 'Administrator privileges required for this action.' });
    return;
  }
  req.session = session;
  next();
}

function calculateCouponDiscount(
  couponCode: string | undefined,
  subtotalInr: number,
): { discountInr: number; appliedCode: string | null; error?: string } {
  if (!couponCode || !couponCode.trim()) {
    return { discountInr: 0, appliedCode: null };
  }
  const db = getDb();
  const normalized = couponCode.trim().toUpperCase();
  const coupon = db.coupons.find((c) => c.code === normalized);
  if (!coupon || !coupon.isActive) {
    return { discountInr: 0, appliedCode: null, error: 'Coupon code is invalid or inactive.' };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
    return { discountInr: 0, appliedCode: null, error: 'This coupon code has expired.' };
  }
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
    return { discountInr: 0, appliedCode: null, error: 'This coupon code has reached its usage limit.' };
  }
  if (subtotalInr < coupon.minOrderInr) {
    return {
      discountInr: 0,
      appliedCode: null,
      error: `Minimum order value of ₹${coupon.minOrderInr} required for ${coupon.code}.`,
    };
  }
  const rawDiscount =
    coupon.discountType === 'percentage'
      ? Math.round((subtotalInr * coupon.discountValue) / 100)
      : coupon.discountValue;
  const discountInr = Math.min(rawDiscount, subtotalInr);
  return { discountInr, appliedCode: coupon.code };
}

function processVerifiedPaymentCapture(params: {
  gatewayOrderId: string;
  gatewayPaymentId: string;
  amountInr: number;
  eventType: string;
}): { ok: boolean; order?: Order; message: string } {
  const db = getDb();
  const order = db.orders.find((o) => o.gatewayOrderId === params.gatewayOrderId);
  if (!order) {
    return { ok: false, message: 'Order not found for gateway order ID.' };
  }
  if (order.status === 'paid') {
    return { ok: true, order, message: 'Order already marked as paid.' };
  }
  if (params.amountInr !== order.totalInr) {
    return { ok: false, message: 'Verified amount mismatch against order total.' };
  }

  order.status = 'paid';
  order.gatewayPaymentId = params.gatewayPaymentId;
  order.signatureVerified = true;
  order.paidAt = new Date().toISOString();

  // Increment real product sales counts and coupon usage atomically
  for (const item of order.items) {
    const product = db.products.find((p) => p.id === item.productId);
    if (product) {
      product.salesCount += item.quantity;
    }
  }
  if (order.couponCode) {
    const coupon = db.coupons.find((c) => c.code === order.couponCode);
    if (coupon) {
      coupon.usedCount += 1;
    }
  }

  recordAuditLog(
    'payment-webhook',
    'PAYMENT_VERIFIED',
    'order',
    order.id,
    `Verified ${params.eventType} for ${order.orderNumber} (₹${order.totalInr})`,
  );
  return { ok: true, order, message: 'Payment verified and downloads unlocked.' };
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || `item-${Date.now()}`;
}

export function createApiRouter() {
  const router = express.Router();
  router.use(apiLimiter);

  // Public health & store metadata (no secrets exposed)
  router.get('/storefront', (_req, res) => {
    const db = getDb();
    const publishedProducts = db.products.filter((p) => p.isPublished);
    const categoriesWithCounts = db.categories
      .slice()
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map((cat) => ({
        ...cat,
        productCount: publishedProducts.filter((p) => p.categoryId === cat.id).length,
      }));

    // Best-selling strictly from real verified sales only
    const bestSellers = publishedProducts
      .filter((p) => p.salesCount > 0)
      .sort((a, b) => b.salesCount - a.salesCount)
      .slice(0, 4)
      .map((p) => sanitizeProductForClient(p));

    const recentVerifiedReviews = db.reviews
      .filter((r) => r.isVerifiedPurchase)
      .slice(0, 6)
      .map((r) => {
        const prod = db.products.find((p) => p.id === r.productId);
        return { ...r, productTitle: prod?.title || '' };
      });

    res.json({
      settings: db.siteSettings,
      paymentMode: getPaymentMode(),
      categories: categoriesWithCounts,
      featured: publishedProducts.filter((p) => p.isFeatured).slice(0, 6).map((p) => sanitizeProductForClient(p)),
      newArrivals: publishedProducts.filter((p) => p.isNewArrival).slice(0, 6).map((p) => sanitizeProductForClient(p)),
      bundles: publishedProducts.filter((p) => p.isBundle).map((p) => sanitizeProductForClient(p)),
      bestSellers,
      verifiedReviews: recentVerifiedReviews,
      totalPublishedProducts: publishedProducts.length,
    });
  });

  // Catalog search, filter, sort
  router.get('/products', (req, res) => {
    const db = getDb();
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const categorySlug = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const priceFilter = typeof req.query.price === 'string' ? req.query.price.trim() : 'all';
    const collection = typeof req.query.collection === 'string' ? req.query.collection.trim() : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort.trim() : 'featured';

    let items = db.products.filter((p) => p.isPublished);

    if (categorySlug && categorySlug !== 'all') {
      const cat = db.categories.find((c) => c.slug === categorySlug || c.id === categorySlug);
      if (cat) {
        items = items.filter((p) => p.categoryId === cat.id);
      } else {
        items = [];
      }
    }

    if (collection) {
      items = items.filter((p) => p.collectionKey === collection || (collection === 'bundles' && p.isBundle));
    }

    if (priceFilter === 'free') {
      items = items.filter((p) => p.isFree || p.priceInr === 0);
    } else if (priceFilter === 'under-500') {
      items = items.filter((p) => p.priceInr > 0 && p.priceInr < 500);
    } else if (priceFilter === '500-1000') {
      items = items.filter((p) => p.priceInr >= 500 && p.priceInr <= 1000);
    } else if (priceFilter === 'over-1000') {
      items = items.filter((p) => p.priceInr > 1000);
    }

    if (q) {
      items = items.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.titleHi.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.fileFormat.toLowerCase().includes(q),
      );
    }

    if (sort === 'price-asc') {
      items.sort((a, b) => a.priceInr - b.priceInr);
    } else if (sort === 'price-desc') {
      items.sort((a, b) => b.priceInr - a.priceInr);
    } else if (sort === 'newest') {
      items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } else if (sort === 'bestselling') {
      items.sort((a, b) => b.salesCount - a.salesCount || Number(b.isFeatured) - Number(a.isFeatured));
    } else {
      items.sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || Number(b.isNewArrival) - Number(a.isNewArrival));
    }

    res.json({ products: items.map((p) => sanitizeProductForClient(p)) });
  });

  // Single product detail + related + verified reviews
  router.get('/products/:slugOrId', (req, res) => {
    const db = getDb();
    const product = db.products.find(
      (p) => p.isPublished && (p.slug === req.params.slugOrId || p.id === req.params.slugOrId),
    );
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const related = db.products
      .filter((p) => p.isPublished && p.id !== product.id && (p.categoryId === product.categoryId || p.isFeatured))
      .slice(0, 3)
      .map((p) => sanitizeProductForClient(p));

    const reviews = db.reviews
      .filter((r) => r.productId === product.id && r.isVerifiedPurchase)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const category = db.categories.find((c) => c.id === product.categoryId) || null;

    res.json({
      product: sanitizeProductForClient(product, true),
      category,
      related,
      reviews,
    });
  });

  // Customer Auth
  router.post('/auth/register', authLimiter, async (req, res) => {
    const schema = z.object({
      fullName: z.string().trim().min(2).max(80),
      email: z.string().trim().email().max(120),
      password: z.string().min(8).max(120),
      phone: z.string().trim().max(24).optional().default(''),
      preferredLanguage: z.enum(['en', 'hi']).optional().default('en'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide a valid name, email, and password (8+ characters).' });
      return;
    }

    const db = getDb();
    const normalizedEmail = parsed.data.email.toLowerCase();
    if (db.users.some((u) => u.email === normalizedEmail)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const newUser = {
      id: `usr-${crypto.randomUUID()}`,
      email: normalizedEmail,
      passwordHash: hashPassword(parsed.data.password),
      fullName: parsed.data.fullName,
      phone: parsed.data.phone || '',
      country: 'IN',
      preferredLanguage: parsed.data.preferredLanguage,
      role: 'customer' as const,
      createdAt: new Date().toISOString(),
    };
    db.users.push(newUser);
    await persistDb();

    const token = signSessionToken({ sub: newUser.id, email: newUser.email, role: newUser.role });
    res.status(201).json({ token, user: sanitizeUserForClient(newUser) });
  });

  router.post('/auth/login', authLimiter, (req, res) => {
    const schema = z.object({
      email: z.string().trim().email(),
      password: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid email and password.' });
      return;
    }

    const db = getDb();
    const user = db.users.find((u) => u.email === parsed.data.email.toLowerCase());
    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken({ sub: user.id, email: user.email, role: user.role });
    res.json({ token, user: sanitizeUserForClient(user) });
  });

  router.get('/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    if (req.session!.role === 'admin' || req.session!.role === 'super_admin') {
      res.json({
        user: {
          id: req.session!.sub,
          email: req.session!.email,
          fullName: db.adminCredential?.displayName || 'Store Administrator',
          phone: '',
          country: 'IN',
          preferredLanguage: 'en',
          role: req.session!.role,
          createdAt: db.adminCredential?.claimedAt || new Date().toISOString(),
        },
      });
      return;
    }
    const user = db.users.find((u) => u.id === req.session!.sub);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.json({ user: sanitizeUserForClient(user) });
  });

  router.patch('/account/profile', requireAuth, async (req: AuthedRequest, res) => {
    const schema = z.object({
      fullName: z.string().trim().min(2).max(80),
      phone: z.string().trim().max(24).optional().default(''),
      country: z.string().trim().min(2).max(4).optional().default('IN'),
      preferredLanguage: z.enum(['en', 'hi']).optional().default('en'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid profile details.' });
      return;
    }
    const db = getDb();
    const user = db.users.find((u) => u.id === req.session!.sub);
    if (!user) {
      res.status(404).json({ error: 'Customer profile not found.' });
      return;
    }
    user.fullName = parsed.data.fullName;
    user.phone = parsed.data.phone;
    user.country = parsed.data.country;
    user.preferredLanguage = parsed.data.preferredLanguage;
    await persistDb();
    res.json({ user: sanitizeUserForClient(user) });
  });

  router.get('/account/orders', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const orders = db.orders
      .filter((o) => o.userId === req.session!.sub)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const downloads = db.downloads
      .filter((d) => d.userId === req.session!.sub)
      .sort((a, b) => new Date(b.downloadedAt).getTime() - new Date(a.downloadedAt).getTime());

    res.json({ orders, downloads });
  });

  // Coupon validation
  router.post('/coupons/validate', (req, res) => {
    const schema = z.object({
      code: z.string().trim().min(1).max(40),
      items: z.array(z.object({ productId: z.string(), quantity: z.number().int().min(1).max(20) })).min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid coupon validation request.' });
      return;
    }

    const db = getDb();
    let subtotalInr = 0;
    for (const item of parsed.data.items) {
      const product = db.products.find((p) => p.id === item.productId && p.isPublished);
      if (product) subtotalInr += product.priceInr * item.quantity;
    }

    const result = calculateCouponDiscount(parsed.data.code, subtotalInr);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ code: result.appliedCode, discountInr: result.discountInr, subtotalInr });
  });

  // Server-authoritative Order Creation (never trusts client prices or paid status)
  router.post('/orders/create', requireAuth, async (req: AuthedRequest, res) => {
    const schema = z.object({
      items: z
        .array(
          z.object({
            productId: z.string().min(1),
            quantity: z.number().int().min(1).max(10),
          }),
        )
        .min(1)
        .max(25),
      couponCode: z.string().trim().max(40).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Your cart is empty or contains invalid items.' });
      return;
    }

    const db = getDb();
    const user = db.users.find((u) => u.id === req.session!.sub);
    const customerEmail = user?.email || req.session!.email;
    const customerName = user?.fullName || db.adminCredential?.displayName || 'Customer';

    const orderItems: OrderItem[] = [];
    let subtotalInr = 0;

    for (const requested of parsed.data.items) {
      const product = db.products.find((p) => p.id === requested.productId && p.isPublished);
      if (!product) {
        res.status(400).json({ error: 'One or more products in your cart are unavailable.' });
        return;
      }
      subtotalInr += product.priceInr * requested.quantity;
      orderItems.push({
        id: `oi-${crypto.randomUUID()}`,
        productId: product.id,
        productTitle: product.title,
        unitPriceInr: product.priceInr,
        quantity: requested.quantity,
        licenseType: product.licenseType,
        downloadsUsed: 0,
        downloadLimit: product.downloadLimit,
        fileFormat: product.fileFormat,
      });
    }

    const couponResult = calculateCouponDiscount(parsed.data.couponCode, subtotalInr);
    if (couponResult.error) {
      res.status(400).json({ error: couponResult.error });
      return;
    }

    const taxableAmount = Math.max(0, subtotalInr - couponResult.discountInr);
    const gstRate = db.siteSettings.gstPercentage ?? 18;
    const taxInr = taxableAmount > 0 ? Math.round((taxableAmount * gstRate) / 100) : 0;
    const totalInr = taxableAmount + taxInr;

    const orderNumber = `ABH-${db.orderSequence++}`;
    const isFreeOrder = totalInr === 0;
    const paymentMode = isFreeOrder ? 'free' : getPaymentMode();
    const gatewayOrderId = isFreeOrder ? null : `order_test_${crypto.randomBytes(6).toString('hex')}`;

    const newOrder: Order = {
      id: `ord-${crypto.randomUUID()}`,
      orderNumber,
      userId: req.session!.sub,
      customerEmail,
      customerName,
      subtotalInr,
      discountInr: couponResult.discountInr,
      taxInr,
      totalInr,
      currency: 'INR',
      couponCode: couponResult.appliedCode,
      status: isFreeOrder ? 'paid' : 'pending',
      paymentMode,
      gatewayOrderId,
      gatewayPaymentId: isFreeOrder ? `free_${orderNumber}` : null,
      signatureVerified: isFreeOrder,
      items: orderItems,
      paidAt: isFreeOrder ? new Date().toISOString() : null,
      createdAt: new Date().toISOString(),
    };

    if (isFreeOrder) {
      for (const item of orderItems) {
        const product = db.products.find((p) => p.id === item.productId);
        if (product) product.salesCount += item.quantity;
      }
      if (couponResult.appliedCode) {
        const coupon = db.coupons.find((c) => c.code === couponResult.appliedCode);
        if (coupon) coupon.usedCount += 1;
      }
    }

    db.orders.unshift(newOrder);
    await persistDb();

    res.status(201).json({
      order: newOrder,
      gatewayConfig: {
        mode: paymentMode,
        keyIdConfigured: Boolean(process.env.RAZORPAY_KEY_ID),
      },
    });
  });

  // Real HMAC-SHA256 Signed Webhook Endpoint (Razorpay-compatible)
  router.post('/webhooks/razorpay', async (req: AuthedRequest, res) => {
    const signature = req.header('x-razorpay-signature');
    const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));

    if (!verifyWebhookSignature(rawBody, signature)) {
      res.status(401).json({ error: 'Invalid webhook signature.' });
      return;
    }

    const eventType = typeof req.body?.event === 'string' ? req.body.event : '';
    const paymentEntity = req.body?.payload?.payment?.entity;
    if (eventType !== 'payment.captured' || !paymentEntity) {
      res.json({ received: true, ignored: true });
      return;
    }

    const amountPaise = Number(paymentEntity.amount);
    const result = processVerifiedPaymentCapture({
      gatewayOrderId: String(paymentEntity.order_id || ''),
      gatewayPaymentId: String(paymentEntity.id || ''),
      amountInr: Math.round(amountPaise / 100),
      eventType,
    });

    if (!result.ok) {
      res.status(400).json({ error: result.message });
      return;
    }

    await persistDb();
    res.json({ received: true, orderNumber: result.order?.orderNumber, status: result.order?.status });
  });

  // Explicit Test-Mode Gateway Callback Simulator
  // Constructs a real HMAC-signed webhook payload and verifies it through the identical cryptographic check.
  // Disabled automatically when PAYMENT_MODE=live.
  router.post('/orders/:orderId/simulate-test-webhook', requireAuth, async (req: AuthedRequest, res) => {
    if (getPaymentMode() !== 'test') {
      res.status(403).json({ error: 'Test-mode payment simulation is disabled in live mode.' });
      return;
    }

    const db = getDb();
    const order = db.orders.find((o) => o.id === req.params.orderId && o.userId === req.session!.sub);
    if (!order || !order.gatewayOrderId) {
      res.status(404).json({ error: 'Pending test-mode order not found.' });
      return;
    }
    if (order.status === 'paid') {
      res.json({ order, signatureVerified: true });
      return;
    }

    const simulatedPaymentId = `pay_test_${crypto.randomBytes(6).toString('hex')}`;
    const payload = {
      event: 'payment.captured',
      mode: 'test',
      payload: {
        payment: {
          entity: {
            id: simulatedPaymentId,
            order_id: order.gatewayOrderId,
            amount: order.totalInr * 100,
            currency: 'INR',
            status: 'captured',
          },
        },
      },
    };
    const rawBody = JSON.stringify(payload);
    const signature = signWebhookBody(rawBody);

    if (!verifyWebhookSignature(rawBody, signature)) {
      res.status(500).json({ error: 'Webhook signature check failed.' });
      return;
    }

    const result = processVerifiedPaymentCapture({
      gatewayOrderId: order.gatewayOrderId,
      gatewayPaymentId: simulatedPaymentId,
      amountInr: order.totalInr,
      eventType: 'payment.captured (test-mode)',
    });
    if (!result.ok) {
      res.status(400).json({ error: result.message });
      return;
    }

    await persistDb();
    res.json({ order: result.order, signatureVerified: true, paymentMode: 'test' });
  });

  // Issue temporary expiring download token (enforces ownership, paid status, and download limit)
  router.post('/downloads/token', requireAuth, (req: AuthedRequest, res) => {
    const schema = z.object({
      productId: z.string().min(1),
      orderId: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid download request.' });
      return;
    }

    const db = getDb();
    const product = db.products.find((p) => p.id === parsed.data.productId);
    if (!product || product.files.length === 0) {
      res.status(404).json({ error: 'Digital asset file not found.' });
      return;
    }

    let orderId: string | null = null;

    if (!product.isFree) {
      const qualifyingOrder = db.orders.find(
        (o) =>
          o.userId === req.session!.sub &&
          o.status === 'paid' &&
          (!parsed.data.orderId || o.id === parsed.data.orderId) &&
          o.items.some((item) => item.productId === product.id),
      );
      if (!qualifyingOrder) {
        res.status(403).json({ error: 'Purchase required before downloading this digital asset.' });
        return;
      }
      const orderItem = qualifyingOrder.items.find((i) => i.productId === product.id)!;
      if (orderItem.downloadsUsed >= orderItem.downloadLimit) {
        res.status(403).json({ error: 'Download limit reached for this order item. Contact support for a reset.' });
        return;
      }
      orderId = qualifyingOrder.id;
    } else {
      const matchingFreeOrder = db.orders.find(
        (o) => o.userId === req.session!.sub && o.items.some((i) => i.productId === product.id),
      );
      orderId = matchingFreeOrder?.id || null;
    }

    const fileMeta = product.files[0];
    const token = signDownloadToken({
      orderId,
      productId: product.id,
      fileId: fileMeta.id,
      userId: req.session!.sub,
    });

    res.json({
      downloadUrl: `/api/downloads/file/${encodeURIComponent(token)}`,
      fileName: fileMeta.fileName,
      expiresInSeconds: 900,
    });
  });

  // Stream private file strictly via valid signed temporary token
  router.get('/downloads/file/:token', async (req, res) => {
    const token = req.params.token;
    const payload = verifyDownloadToken(token);
    if (!payload) {
      res.status(403).json({ error: 'Download link is invalid or has expired.' });
      return;
    }

    const db = getDb();
    const product = db.products.find((p) => p.id === payload.productId);
    const fileMeta = product?.files.find((f) => f.id === payload.fileId);
    if (!product || !fileMeta) {
      res.status(404).json({ error: 'Requested digital file is no longer available.' });
      return;
    }

    if (!product.isFree) {
      const order = db.orders.find((o) => o.id === payload.orderId && o.userId === payload.userId && o.status === 'paid');
      const orderItem = order?.items.find((i) => i.productId === product.id);
      if (!order || !orderItem) {
        res.status(403).json({ error: 'Unauthorized download attempt.' });
        return;
      }
      if (orderItem.downloadsUsed >= orderItem.downloadLimit) {
        res.status(403).json({ error: 'Download limit reached.' });
        return;
      }
      orderItem.downloadsUsed += 1;
    }

    const resolvedPath = resolveSafeFilePath(PRIVATE_FILES_DIR, fileMeta.storageKey);
    if (!resolvedPath || !fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'Private asset file missing on server storage.' });
      return;
    }

    const user = db.users.find((u) => u.id === payload.userId);
    db.downloads.unshift({
      id: `dl-${crypto.randomUUID()}`,
      orderId: payload.orderId,
      productId: product.id,
      productTitle: product.title,
      fileName: fileMeta.fileName,
      userId: payload.userId,
      customerEmail: user?.email || 'account-user',
      downloadedAt: new Date().toISOString(),
    });
    await persistDb();

    res.setHeader('Content-Type', fileMeta.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${sanitizeFileName(fileMeta.fileName)}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    fs.createReadStream(resolvedPath).pipe(res);
  });

  // Verified-buyer Reviews
  router.post('/products/:productId/reviews', requireAuth, async (req: AuthedRequest, res) => {
    const schema = z.object({
      rating: z.number().int().min(1).max(5),
      title: z.string().trim().min(2).max(90),
      comment: z.string().trim().min(10).max(800),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please include a rating (1-5), short headline, and review text.' });
      return;
    }

    const db = getDb();
    const product = db.products.find((p) => p.id === req.params.productId);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const verifiedOrder = db.orders.find(
      (o) =>
        o.userId === req.session!.sub &&
        o.status === 'paid' &&
        o.items.some((i) => i.productId === product.id),
    );
    if (!verifiedOrder) {
      res.status(403).json({ error: 'Only verified buyers who completed an order can review this product.' });
      return;
    }

    if (db.reviews.some((r) => r.productId === product.id && r.userId === req.session!.sub)) {
      res.status(409).json({ error: 'You have already submitted a verified review for this product.' });
      return;
    }

    const user = db.users.find((u) => u.id === req.session!.sub);
    const review = {
      id: `rev-${crypto.randomUUID()}`,
      productId: product.id,
      userId: req.session!.sub,
      orderId: verifiedOrder.id,
      authorName: user?.fullName || 'Verified Buyer',
      rating: parsed.data.rating,
      title: parsed.data.title,
      comment: parsed.data.comment,
      isVerifiedPurchase: true,
      createdAt: new Date().toISOString(),
    };
    db.reviews.unshift(review);
    await persistDb();
    res.status(201).json({ review });
  });

  // Newsletter & Contact Forms
  router.post('/newsletter', formLimiter, async (req, res) => {
    const schema = z.object({
      email: z.string().trim().email().max(120),
      language: z.enum(['en', 'hi']).optional().default('en'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const db = getDb();
    const email = parsed.data.email.toLowerCase();
    if (!db.newsletter.some((n) => n.email === email)) {
      db.newsletter.push({
        id: `nl-${crypto.randomUUID()}`,
        email,
        language: parsed.data.language,
        createdAt: new Date().toISOString(),
      });
      await persistDb();
    }
    res.status(201).json({ subscribed: true });
  });

  router.post('/contact', formLimiter, async (req, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(80),
      email: z.string().trim().email().max(120),
      subject: z.string().trim().min(3).max(140),
      message: z.string().trim().min(10).max(2000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all fields with a brief message.' });
      return;
    }
    const db = getDb();
    db.contacts.unshift({
      id: `msg-${crypto.randomUUID()}`,
      name: parsed.data.name,
      email: parsed.data.email.toLowerCase(),
      subject: parsed.data.subject,
      message: parsed.data.message,
      status: 'open',
      createdAt: new Date().toISOString(),
    });
    await persistDb();
    res.status(201).json({ submitted: true });
  });

  // =============================================
  // ADMIN SETUP & AUTH (First-run Claim + Env Override)
  // =============================================
  router.get('/admin/status', (_req, res) => {
    const db = getDb();
    const envOverride = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    res.json({
      configured: envOverride || Boolean(db.adminCredential),
      mode: envOverride ? 'env_override' : db.adminCredential ? 'claimed' : 'first_run',
    });
  });

  router.post('/admin/claim', authLimiter, async (req, res) => {
    const db = getDb();
    const envOverride = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    if (envOverride || db.adminCredential) {
      res.status(403).json({ error: 'Administrator access is already configured and locked.' });
      return;
    }

    const schema = z.object({
      email: z.string().trim().email().max(120),
      displayName: z.string().trim().min(2).max(80),
      password: z.string().min(10).max(120),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide a valid email, name, and strong password (10+ characters).' });
      return;
    }

    db.adminCredential = {
      email: parsed.data.email.toLowerCase(),
      displayName: parsed.data.displayName,
      passwordHash: hashPassword(parsed.data.password),
      claimedAt: new Date().toISOString(),
    };
    recordAuditLog(db.adminCredential.email, 'ADMIN_CLAIMED', 'admin', 'primary', 'Initial administrator account configured.');
    await persistDb();

    const token = signSessionToken({
      sub: 'admin-primary',
      email: db.adminCredential.email,
      role: 'super_admin',
    });
    res.status(201).json({
      token,
      user: {
        id: 'admin-primary',
        email: db.adminCredential.email,
        fullName: db.adminCredential.displayName,
        phone: '',
        country: 'IN',
        preferredLanguage: 'en',
        role: 'super_admin',
        createdAt: db.adminCredential.claimedAt,
      },
    });
  });

  router.post('/admin/login', authLimiter, (req, res) => {
    const schema = z.object({
      email: z.string().trim().email().optional(),
      password: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter your administrator credentials.' });
      return;
    }

    const db = getDb();
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() || 'admin@abhimandigital.store';

    if (envPasscode) {
      if (!safeCompareStrings(parsed.data.password, envPasscode)) {
        res.status(401).json({ error: 'Invalid administrator passcode.' });
        return;
      }
      const token = signSessionToken({ sub: 'admin-env', email: envEmail, role: 'super_admin' });
      res.json({
        token,
        user: {
          id: 'admin-env',
          email: envEmail,
          fullName: 'Store Administrator',
          phone: '',
          country: 'IN',
          preferredLanguage: 'en',
          role: 'super_admin',
          createdAt: new Date().toISOString(),
        },
      });
      return;
    }

    if (!db.adminCredential) {
      res.status(403).json({ error: 'Admin setup has not been claimed yet.' });
      return;
    }

    const matchesEmail = !parsed.data.email || parsed.data.email.toLowerCase() === db.adminCredential.email;
    if (!matchesEmail || !verifyPassword(parsed.data.password, db.adminCredential.passwordHash)) {
      res.status(401).json({ error: 'Invalid administrator email or password.' });
      return;
    }

    const token = signSessionToken({
      sub: 'admin-primary',
      email: db.adminCredential.email,
      role: 'super_admin',
    });
    res.json({
      token,
      user: {
        id: 'admin-primary',
        email: db.adminCredential.email,
        fullName: db.adminCredential.displayName,
        phone: '',
        country: 'IN',
        preferredLanguage: 'en',
        role: 'super_admin',
        createdAt: db.adminCredential.claimedAt,
      },
    });
  });

  // =============================================
  // PROTECTED ADMIN DASHBOARD ROUTES
  // =============================================
  router.get('/admin/overview', requireAdmin, (_req, res) => {
    const db = getDb();
    res.json({
      analytics: computeAnalyticsSummary(),
      paymentMode: getPaymentMode(),
      products: db.products.map((p) => sanitizeProductForClient(p, true)),
      categories: db.categories.slice().sort((a, b) => a.displayOrder - b.displayOrder),
      orders: db.orders.slice(0, 100),
      customers: db.users.filter((u) => u.role === 'customer').map((u) => sanitizeUserForClient(u)),
      coupons: db.coupons,
      settings: db.siteSettings,
      auditLogs: db.auditLogs.slice(0, 50),
      contacts: db.contacts.slice(0, 50),
      newsletterCount: db.newsletter.length,
    });
  });

  // Admin Product CRUD
  const productPayloadSchema = z.object({
    title: z.string().trim().min(2).max(120),
    titleHi: z.string().trim().max(120).optional().default(''),
    subtitle: z.string().trim().min(4).max(200),
    description: z.string().trim().min(10).max(3000),
    descriptionHi: z.string().trim().max(3000).optional().default(''),
    categoryId: z.string().min(1),
    priceInr: z.number().int().min(0).max(500000),
    compareAtPriceInr: z.number().int().min(0).max(500000).nullable().optional(),
    isFree: z.boolean().optional(),
    isBundle: z.boolean().optional().default(false),
    isFeatured: z.boolean().optional().default(false),
    isNewArrival: z.boolean().optional().default(true),
    isPublished: z.boolean().optional().default(true),
    coverTheme: z.enum(['navy', 'electric', 'slate', 'ice']).optional().default('navy'),
    fileFormat: z.string().trim().min(1).max(60),
    fileSizeLabel: z.string().trim().min(1).max(40),
    compatibility: z.string().trim().min(1).max(160),
    licenseType: z.string().trim().min(1).max(80),
    licenseSummary: z.string().trim().max(300).optional().default('Standard commercial license.'),
    features: z.array(z.string().trim().min(1)).max(12).optional().default([]),
    whatsIncluded: z.array(z.string().trim().min(1)).max(12).optional().default([]),
    downloadLimit: z.number().int().min(1).max(200).optional().default(10),
    previewUrl: z.string().trim().max(300).optional(),
  });

  router.post('/admin/products', requireAdmin, async (req: AuthedRequest, res) => {
    const parsed = productPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please fill out all required product fields accurately.' });
      return;
    }

    const db = getDb();
    if (!db.categories.some((c) => c.id === parsed.data.categoryId)) {
      res.status(400).json({ error: 'Selected category does not exist.' });
      return;
    }

    const id = `prod-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const isFree = parsed.data.isFree ?? parsed.data.priceInr === 0;
    const finalPrice = isFree ? 0 : parsed.data.priceInr;

    const previews =
      parsed.data.previewUrl && isSafeHttpOrRelativeUrl(parsed.data.previewUrl)
        ? [{ id: `prev-${crypto.randomUUID().slice(0, 8)}`, url: parsed.data.previewUrl, alt: `${parsed.data.title} preview`, isPrimary: true }]
        : [];

    const newProduct = {
      id,
      slug: `${slugify(parsed.data.title)}-${id.slice(-4)}`,
      categoryId: parsed.data.categoryId,
      title: parsed.data.title,
      titleHi: parsed.data.titleHi || parsed.data.title,
      subtitle: parsed.data.subtitle,
      description: parsed.data.description,
      descriptionHi: parsed.data.descriptionHi || parsed.data.description,
      priceInr: finalPrice,
      compareAtPriceInr: parsed.data.compareAtPriceInr ?? null,
      isFree,
      isBundle: parsed.data.isBundle,
      isFeatured: parsed.data.isFeatured,
      isNewArrival: parsed.data.isNewArrival,
      isPublished: parsed.data.isPublished,
      collectionKey: isFree ? 'free-resources' : parsed.data.isBundle ? 'founder-launch' : null,
      coverTheme: parsed.data.coverTheme,
      fileFormat: parsed.data.fileFormat,
      fileSizeLabel: parsed.data.fileSizeLabel,
      compatibility: parsed.data.compatibility,
      licenseType: parsed.data.licenseType,
      licenseSummary: parsed.data.licenseSummary,
      features: parsed.data.features,
      whatsIncluded: parsed.data.whatsIncluded,
      downloadLimit: parsed.data.downloadLimit,
      salesCount: 0,
      previews,
      files: [],
      createdAt: now,
      updatedAt: now,
    };

    db.products.unshift(newProduct);
    recordAuditLog(req.session!.email, 'PRODUCT_CREATED', 'product', id, `Created product "${newProduct.title}" (₹${newProduct.priceInr})`);
    await persistDb();
    res.status(201).json({ product: sanitizeProductForClient(newProduct, true) });
  });

  router.patch('/admin/products/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const parsed = productPayloadSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid product update payload.' });
      return;
    }

    const db = getDb();
    const product = db.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    Object.assign(product, {
      ...(parsed.data.title !== undefined && { title: parsed.data.title }),
      ...(parsed.data.titleHi !== undefined && { titleHi: parsed.data.titleHi }),
      ...(parsed.data.subtitle !== undefined && { subtitle: parsed.data.subtitle }),
      ...(parsed.data.description !== undefined && { description: parsed.data.description }),
      ...(parsed.data.categoryId !== undefined && { categoryId: parsed.data.categoryId }),
      ...(parsed.data.priceInr !== undefined && { priceInr: parsed.data.priceInr }),
      ...(parsed.data.isFree !== undefined && { isFree: parsed.data.isFree }),
      ...(parsed.data.isBundle !== undefined && { isBundle: parsed.data.isBundle }),
      ...(parsed.data.isFeatured !== undefined && { isFeatured: parsed.data.isFeatured }),
      ...(parsed.data.isNewArrival !== undefined && { isNewArrival: parsed.data.isNewArrival }),
      ...(parsed.data.isPublished !== undefined && { isPublished: parsed.data.isPublished }),
      ...(parsed.data.fileFormat !== undefined && { fileFormat: parsed.data.fileFormat }),
      ...(parsed.data.fileSizeLabel !== undefined && { fileSizeLabel: parsed.data.fileSizeLabel }),
      ...(parsed.data.compatibility !== undefined && { compatibility: parsed.data.compatibility }),
      ...(parsed.data.licenseType !== undefined && { licenseType: parsed.data.licenseType }),
      ...(parsed.data.downloadLimit !== undefined && { downloadLimit: parsed.data.downloadLimit }),
      updatedAt: new Date().toISOString(),
    });
    if (product.isFree) product.priceInr = 0;

    recordAuditLog(req.session!.email, 'PRODUCT_UPDATED', 'product', product.id, `Updated product "${product.title}"`);
    await persistDb();
    res.json({ product: sanitizeProductForClient(product, true) });
  });

  router.delete('/admin/products/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const db = getDb();
    const index = db.products.findIndex((p) => p.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const [removed] = db.products.splice(index, 1);
    recordAuditLog(req.session!.email, 'PRODUCT_DELETED', 'product', removed.id, `Deleted product "${removed.title}"`);
    await persistDb();
    res.json({ deleted: true });
  });

  // Admin Private Digital File Upload (base64 validated & stored outside public root)
  router.post('/admin/products/:id/upload-file', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      fileName: z.string().min(1).max(120),
      mimeType: z.string().min(1).max(120),
      contentBase64: z.string().min(1).max(14_000_000), // ~10 MB binary
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'File upload payload is invalid or exceeds the 10 MB limit.' });
      return;
    }

    const db = getDb();
    const product = db.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const safeName = sanitizeFileName(parsed.data.fileName);
    const ext = path.extname(safeName).toLowerCase();
    if (!ALLOWED_DIGITAL_EXTS.has(ext)) {
      res.status(400).json({ error: `Unsupported file extension "${ext}". Allowed: PDF, ZIP, MD, TXT, CSV, JSON, Office docs.` });
      return;
    }

    const buffer = Buffer.from(parsed.data.contentBase64, 'base64');
    if (buffer.byteLength === 0 || buffer.byteLength > 10 * 1024 * 1024) {
      res.status(400).json({ error: 'File must be non-empty and under 10 MB.' });
      return;
    }

    const storageKey = `${crypto.randomUUID()}-${safeName}`;
    const targetPath = resolveSafeFilePath(PRIVATE_FILES_DIR, storageKey);
    if (!targetPath) {
      res.status(400).json({ error: 'Invalid storage filename.' });
      return;
    }

    fs.mkdirSync(PRIVATE_FILES_DIR, { recursive: true });
    await fs.promises.writeFile(targetPath, buffer);

    const fileMeta = {
      id: `file-${crypto.randomUUID().slice(0, 8)}`,
      fileName: safeName,
      storageKey,
      mimeType: parsed.data.mimeType.slice(0, 100),
      byteSize: buffer.byteLength,
      version: '1.0',
      checksumSha256: crypto.createHash('sha256').update(buffer).digest('hex'),
    };
    product.files = [fileMeta, ...product.files];
    product.fileSizeLabel =
      buffer.byteLength >= 1024 * 1024
        ? `${(buffer.byteLength / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(buffer.byteLength / 1024))} KB`;
    product.updatedAt = new Date().toISOString();

    recordAuditLog(req.session!.email, 'FILE_UPLOADED', 'product', product.id, `Uploaded private asset "${safeName}"`);
    await persistDb();
    res.status(201).json({ product: sanitizeProductForClient(product, true) });
  });

  // Admin Preview Image Upload (PNG/JPG/WEBP only — blocks SVG/HTML stored XSS)
  router.post('/admin/products/:id/upload-preview', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      fileName: z.string().min(1).max(120),
      contentBase64: z.string().min(1).max(4_500_000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Image upload must be a PNG, JPG, or WEBP under 3 MB.' });
      return;
    }

    const db = getDb();
    const product = db.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const safeName = sanitizeFileName(parsed.data.fileName);
    const ext = path.extname(safeName).toLowerCase();
    if (!ALLOWED_PREVIEW_EXTS.has(ext)) {
      res.status(400).json({ error: 'Only PNG, JPG, and WEBP preview images are allowed.' });
      return;
    }

    const buffer = Buffer.from(parsed.data.contentBase64, 'base64');
    if (buffer.byteLength === 0 || buffer.byteLength > 3 * 1024 * 1024) {
      res.status(400).json({ error: 'Preview image must be under 3 MB.' });
      return;
    }

    const diskName = `${crypto.randomUUID()}${ext}`;
    const targetPath = resolveSafeFilePath(PUBLIC_PREVIEWS_DIR, diskName);
    if (!targetPath) {
      res.status(400).json({ error: 'Invalid preview image filename.' });
      return;
    }

    fs.mkdirSync(PUBLIC_PREVIEWS_DIR, { recursive: true });
    await fs.promises.writeFile(targetPath, buffer);

    product.previews.unshift({
      id: `prev-${crypto.randomUUID().slice(0, 8)}`,
      url: `/api/previews/${diskName}`,
      alt: `${product.title} preview`,
      isPrimary: true,
    });
    product.updatedAt = new Date().toISOString();

    recordAuditLog(req.session!.email, 'PREVIEW_UPLOADED', 'product', product.id, `Uploaded preview image for "${product.title}"`);
    await persistDb();
    res.status(201).json({ product: sanitizeProductForClient(product, true) });
  });

  // Safe Preview Image Serving (allowlist extensions + nosniff)
  router.get('/previews/:fileName', (req, res) => {
    const clean = path.basename(req.params.fileName);
    const ext = path.extname(clean).toLowerCase();
    const mime = ALLOWED_PREVIEW_EXTS.get(ext);
    if (!mime) {
      res.status(404).end();
      return;
    }
    const target = resolveSafeFilePath(PUBLIC_PREVIEWS_DIR, clean);
    if (!target || !fs.existsSync(target)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    fs.createReadStream(target).pipe(res);
  });

  // Admin Categories
  router.post('/admin/categories', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      nameEn: z.string().trim().min(2).max(60),
      nameHi: z.string().trim().min(2).max(60),
      descriptionEn: z.string().trim().max(240).optional().default(''),
      descriptionHi: z.string().trim().max(240).optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide English and Hindi category names.' });
      return;
    }
    const db = getDb();
    const category = {
      id: `cat-${crypto.randomUUID().slice(0, 8)}`,
      slug: slugify(parsed.data.nameEn),
      nameEn: parsed.data.nameEn,
      nameHi: parsed.data.nameHi,
      descriptionEn: parsed.data.descriptionEn,
      descriptionHi: parsed.data.descriptionHi,
      displayOrder: db.categories.length + 1,
    };
    db.categories.push(category);
    recordAuditLog(req.session!.email, 'CATEGORY_CREATED', 'category', category.id, `Added category "${category.nameEn}"`);
    await persistDb();
    res.status(201).json({ category });
  });

  // Admin Coupons
  router.post('/admin/coupons', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      code: z.string().trim().min(3).max(24),
      discountType: z.enum(['percentage', 'fixed']),
      discountValue: z.number().int().min(1).max(100000),
      minOrderInr: z.number().int().min(0).max(500000).optional().default(0),
      maxUses: z.number().int().min(1).nullable().optional().default(null),
      expiresAt: z.string().nullable().optional().default(null),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide valid coupon details.' });
      return;
    }
    if (parsed.data.discountType === 'percentage' && parsed.data.discountValue > 90) {
      res.status(400).json({ error: 'Percentage coupons cannot exceed 90%.' });
      return;
    }

    const db = getDb();
    const code = parsed.data.code.toUpperCase();
    if (db.coupons.some((c) => c.code === code)) {
      res.status(409).json({ error: 'A coupon with this code already exists.' });
      return;
    }

    const coupon = {
      id: `cpn-${crypto.randomUUID().slice(0, 8)}`,
      code,
      discountType: parsed.data.discountType,
      discountValue: parsed.data.discountValue,
      minOrderInr: parsed.data.minOrderInr,
      maxUses: parsed.data.maxUses,
      usedCount: 0,
      isActive: true,
      expiresAt: parsed.data.expiresAt,
      createdAt: new Date().toISOString(),
    };
    db.coupons.unshift(coupon);
    recordAuditLog(req.session!.email, 'COUPON_CREATED', 'coupon', coupon.id, `Created coupon ${coupon.code}`);
    await persistDb();
    res.status(201).json({ coupon });
  });

  router.patch('/admin/coupons/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const db = getDb();
    const coupon = db.coupons.find((c) => c.id === req.params.id);
    if (!coupon) {
      res.status(404).json({ error: 'Coupon not found.' });
      return;
    }
    coupon.isActive = Boolean(req.body?.isActive);
    recordAuditLog(req.session!.email, 'COUPON_TOGGLED', 'coupon', coupon.id, `Set ${coupon.code} active=${coupon.isActive}`);
    await persistDb();
    res.json({ coupon });
  });

  // Admin Site Settings / Homepage CMS
  router.patch('/admin/settings', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      heroEyebrow: z.string().trim().max(80).optional(),
      heroTitleEn: z.string().trim().min(5).max(160).optional(),
      heroTitleHi: z.string().trim().min(5).max(160).optional(),
      heroSubtitleEn: z.string().trim().min(10).max(320).optional(),
      heroSubtitleHi: z.string().trim().min(10).max(320).optional(),
      announcementBar: z.string().trim().max(180).optional(),
      supportEmail: z.string().trim().email().max(120).optional(),
      gstPercentage: z.number().int().min(0).max(28).optional(),
      featuredCollectionTitle: z.string().trim().max(120).optional(),
      featuredCollectionDescription: z.string().trim().max(280).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid site settings update.' });
      return;
    }
    const db = getDb();
    db.siteSettings = { ...db.siteSettings, ...parsed.data };
    recordAuditLog(req.session!.email, 'SETTINGS_UPDATED', 'site_settings', 'global', 'Updated homepage content and store settings.');
    await persistDb();
    res.json({ settings: db.siteSettings });
  });

  return router;
}
