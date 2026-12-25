import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Menu, Search, ShoppingBag, X } from 'lucide-react';
import type {
  CartItem,
  Category,
  Language,
  Order,
  Product,
  Review,
  SiteSettings,
  UserProfile,
} from './shared/types.ts';
import { COPY } from './lib/i18n.ts';
import { apiRequest, setAuthToken } from './lib/api.ts';
import { ProductCard } from './components/ProductCard.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { ProductDetailView } from './components/ProductDetailView.tsx';
import { AccountView } from './components/AccountView.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { LegalPages, type LegalPageKey } from './components/LegalPages.tsx';
import { InvoiceModal } from './components/InvoiceModal.tsx';

type ViewState =
  | { name: 'home' }
  | { name: 'shop'; category?: string; collection?: string; query?: string }
  | { name: 'product'; slug: string }
  | { name: 'account' }
  | { name: 'admin' }
  | { name: 'legal'; page: LegalPageKey };

const HERO_IMAGE = '/src/assets/images/hero_digital_studio_1798200762615.jpg';
const CART_STORAGE_KEY = 'abhiman_store_cart_v1';

interface StorefrontPayload {
  settings: SiteSettings;
  paymentMode: 'test' | 'live';
  categories: Category[];
  featured: Product[];
  newArrivals: Product[];
  bundles: Product[];
  bestSellers: Product[];
  verifiedReviews: Review[];
  totalPublishedProducts: number;
}

export default function App() {
  const [view, setView] = useState<ViewState>({ name: 'home' });
  const [language, setLanguage] = useState<Language>('en');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);

  const [storefront, setStorefront] = useState<StorefrontPayload | null>(null);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [loadingStore, setLoadingStore] = useState(true);

  // Shop filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedPrice, setSelectedPrice] = useState('all');
  const [selectedSort, setSelectedSort] = useState('featured');
  const [selectedCollection, setSelectedCollection] = useState('');

  // Auth held strictly in memory
  const [user, setUser] = useState<UserProfile | null>(null);

  // Persistent cart items only (never auth tokens)
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [toast, setToast] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

  // Newsletter
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterDone, setNewsletterDone] = useState(false);
  const [newsletterError, setNewsletterError] = useState('');

  const t = COPY[language];

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3600);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  const loadStoreData = useCallback(async () => {
    try {
      const [sf, prods] = await Promise.all([
        apiRequest<StorefrontPayload>('/api/storefront'),
        apiRequest<{ products: Product[] }>('/api/products'),
      ]);
      setStorefront(sf);
      setAllProducts(prods.products);
    } catch (err) {
      console.error('Failed to load storefront:', err);
    } finally {
      setLoadingStore(false);
    }
  }, []);

  useEffect(() => {
    loadStoreData();
  }, [loadStoreData]);

  const navigate = (next: ViewState) => {
    setView(next);
    setMobileMenuOpen(false);
    if (next.name === 'shop') {
      if (next.category !== undefined) setSelectedCategory(next.category || 'all');
      if (next.collection !== undefined) setSelectedCollection(next.collection || '');
      if (next.query !== undefined) setSearchQuery(next.query || '');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        return prev.map((item) =>
          item.productId === product.id ? { ...item, quantity: Math.min(10, item.quantity + 1) } : item,
        );
      }
      return [...prev, { productId: product.id, quantity: 1 }];
    });
    notify(`${product.title} added to bag.`);
    setCartOpen(true);
  };

  const handleUpdateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => (item.productId === productId ? { ...item, quantity: item.quantity + delta } : item))
        .filter((item) => item.quantity > 0),
    );
  };

  const handleRemoveFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const handleSignOut = () => {
    setAuthToken(null);
    setUser(null);
    notify('Signed out securely.');
    navigate({ name: 'home' });
  };

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewsletterError('');
    try {
      await apiRequest('/api/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: newsletterEmail, language }),
      });
      setNewsletterDone(true);
      setNewsletterEmail('');
    } catch (err) {
      setNewsletterError(err instanceof Error ? err.message : 'Unable to subscribe.');
    }
  };

  const cartIds = useMemo(() => new Set(cart.map((c) => c.productId)), [cart]);
  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  const categories = storefront?.categories || [];
  const settings = storefront?.settings;

  const filteredProducts = useMemo(() => {
    let items = allProducts.slice();
    if (selectedCategory !== 'all') {
      const cat = categories.find((c) => c.slug === selectedCategory || c.id === selectedCategory);
      items = cat ? items.filter((p) => p.categoryId === cat.id) : [];
    }
    if (selectedCollection) {
      items = items.filter(
        (p) => p.collectionKey === selectedCollection || (selectedCollection === 'bundles' && p.isBundle),
      );
    }
    if (selectedPrice === 'free') items = items.filter((p) => p.isFree || p.priceInr === 0);
    if (selectedPrice === 'under-500') items = items.filter((p) => p.priceInr > 0 && p.priceInr < 500);
    if (selectedPrice === '500-1000') items = items.filter((p) => p.priceInr >= 500 && p.priceInr <= 1000);
    if (selectedPrice === 'over-1000') items = items.filter((p) => p.priceInr > 1000);

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      items = items.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.titleHi.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q) ||
          p.fileFormat.toLowerCase().includes(q),
      );
    }

    if (selectedSort === 'price-asc') items.sort((a, b) => a.priceInr - b.priceInr);
    else if (selectedSort === 'price-desc') items.sort((a, b) => b.priceInr - a.priceInr);
    else if (selectedSort === 'newest')
      items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    else if (selectedSort === 'bestselling')
      items.sort((a, b) => b.salesCount - a.salesCount || Number(b.isFeatured) - Number(a.isFeatured));
    else items.sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));

    return items;
  }, [allProducts, categories, selectedCategory, selectedCollection, selectedPrice, searchQuery, selectedSort]);

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#071426]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur-sm border-b border-[#E4EAF2]">
        <div className="mx-auto max-w-6xl h-full px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate({ name: 'home' })}
            className="text-[15px] font-bold tracking-tight text-[#071426] whitespace-nowrap shrink-0 cursor-pointer focus-ring"
          >
            {t.brand}
          </button>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4B5B72]" aria-label="Primary">
            <button
              type="button"
              onClick={() => navigate({ name: 'home' })}
              className={`hover:text-[#071426] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view.name === 'home' ? 'text-[#071426]' : ''
              }`}
            >
              {t.navHome}
            </button>
            <button
              type="button"
              onClick={() => navigate({ name: 'shop', category: 'all', collection: '' })}
              className={`hover:text-[#071426] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view.name === 'shop' ? 'text-[#071426]' : ''
              }`}
            >
              {t.navShop}
            </button>
            <button
              type="button"
              onClick={() => navigate({ name: 'shop', category: 'all', collection: 'bundles' })}
              className="hover:text-[#071426] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.navCollections}
            </button>
            <button
              type="button"
              onClick={() => navigate({ name: 'legal', page: 'about' })}
              className="hover:text-[#071426] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.navAbout}
            </button>
            <button
              type="button"
              onClick={() => navigate({ name: 'legal', page: 'contact' })}
              className="hover:text-[#071426] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.navContact}
            </button>
          </nav>

          {/* Zone 3: Minimal Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#071426] text-white hover:bg-[#268BFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-ring"
              aria-label={`Open shopping bag (${cartCount} items)`}
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span className="tabular-nums">
                {t.bag} ({cartCount})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden inline-flex h-10 w-10 items-center justify-center text-[#071426] cursor-pointer focus-ring"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-[#E4EAF2] px-6 py-4 space-y-3 shadow-lg">
            <div className="flex flex-col space-y-1 text-sm font-medium text-[#071426]">
              <button type="button" onClick={() => navigate({ name: 'home' })} className="py-2.5 text-left border-b border-[#E4EAF2]">
                {t.navHome}
              </button>
              <button
                type="button"
                onClick={() => navigate({ name: 'shop', category: 'all', collection: '' })}
                className="py-2.5 text-left border-b border-[#E4EAF2]"
              >
                {t.navShop}
              </button>
              <button
                type="button"
                onClick={() => navigate({ name: 'shop', category: 'all', collection: 'bundles' })}
                className="py-2.5 text-left border-b border-[#E4EAF2]"
              >
                {t.navCollections}
              </button>
              <button type="button" onClick={() => navigate({ name: 'legal', page: 'about' })} className="py-2.5 text-left border-b border-[#E4EAF2]">
                {t.navAbout}
              </button>
              <button type="button" onClick={() => navigate({ name: 'legal', page: 'contact' })} className="py-2.5 text-left border-b border-[#E4EAF2]">
                {t.navContact}
              </button>
              <button type="button" onClick={() => navigate({ name: 'account' })} className="py-2.5 text-left border-b border-[#E4EAF2]">
                {user ? user.fullName : t.account}
              </button>
              <div className="pt-2 flex items-center justify-between text-xs text-[#6A7A90]">
                <button type="button" onClick={() => setLanguage((l) => (l === 'en' ? 'hi' : 'en'))} className="text-[#268BFF] font-medium">
                  {t.switchLang}
                </button>
                <button type="button" onClick={() => navigate({ name: 'admin' })}>
                  {t.admin}
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {view.name === 'home' && (
          <div>
            {/* Hero Section — Deep Navy architectural centerpiece */}
            <section className="relative bg-[#071426] text-white overflow-hidden">
              <img
                src={HERO_IMAGE}
                alt="Architectural translucent digital asset panels"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-85"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#071426] via-[#071426]/90 to-[#071426]/35" />

              <div className="relative z-10 mx-auto max-w-6xl px-6 py-20 lg:py-28">
                <div className="max-w-xl space-y-6">
                  <div className="flex items-center gap-3 text-xs text-white/75">
                    <span>{settings?.heroEyebrow || 'ABHIMAN AI GROUP'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t.tagline}</span>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => setLanguage((l) => (l === 'en' ? 'hi' : 'en'))}
                      className="text-[#64B2FF] hover:text-white transition-colors cursor-pointer"
                    >
                      {t.switchLang}
                    </button>
                  </div>

                  <h1 className="text-[clamp(2.25rem,4.2vw,3.5rem)] font-semibold leading-[1.08] tracking-[-0.03em] text-white">
                    {language === 'hi'
                      ? settings?.heroTitleHi || 'आधुनिक रचनाकारों के लिए प्रीमियम डिजिटल संसाधन।'
                      : settings?.heroTitleEn || 'Digital tools engineered for modern creators and teams.'}
                  </h1>

                  <p className="text-[15px] sm:text-base leading-[1.65] text-white/80 max-w-[54ch]">
                    {language === 'hi'
                      ? settings?.heroSubtitleHi ||
                        'ई-बुक, कैनवा टेम्पलेट्स, नोशन वर्कस्पेस, एआई प्रॉम्प्ट्स और वेबसाइट किट।'
                      : settings?.heroSubtitleEn ||
                        'Discover precision-built e-books, Canva systems, Notion workspaces, AI prompt libraries, spreadsheets, and website kits—delivered instantly in INR.'}
                  </p>

                  {/* Hero Search Bar */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      navigate({ name: 'shop', category: 'all', collection: '', query: searchQuery });
                    }}
                    className="flex bg-white p-1.5 max-w-lg"
                  >
                    <div className="flex items-center pl-3 text-[#6A7A90]">
                      <Search className="h-4 w-4" />
                    </div>
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t.searchPlaceholder}
                      className="flex-1 px-3 py-2 text-sm text-[#071426] placeholder:text-[#6A7A90] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 bg-[#268BFF] text-white text-xs font-medium hover:bg-[#1474E6] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Search
                    </button>
                  </form>

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <button
                      type="button"
                      onClick={() => navigate({ name: 'shop', category: 'all', collection: '' })}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-white text-[#071426] hover:bg-[#EEF5FF] transition-colors cursor-pointer"
                    >
                      <span>{t.exploreShop}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate({ name: 'shop', category: 'all', collection: 'free-resources' })}
                      className="text-sm font-medium text-white/90 hover:text-white underline underline-offset-4 cursor-pointer"
                    >
                      {t.viewFreeResources}
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate({ name: 'account' })}
                      className="text-sm font-medium text-white/75 hover:text-white cursor-pointer"
                    >
                      {user ? `${user.fullName}` : t.account}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Featured Releases */}
            <section className="mx-auto max-w-6xl px-6 py-20 space-y-10">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E4EAF2] pb-5">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-semibold text-[#071426]">{t.featuredHeading}</h2>
                  <p className="mt-1.5 text-sm text-[#4B5B72]">{t.featuredSub}</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate({ name: 'shop', category: 'all', collection: '' })}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#268BFF] hover:text-[#1474E6] whitespace-nowrap cursor-pointer"
                >
                  <span>View all {storefront?.totalPublishedProducts || allProducts.length} products</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {loadingStore ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="aspect-[4/5] bg-[#F7F9FC] border border-[#E4EAF2] animate-pulse" />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {(storefront?.featured || []).slice(0, 6).map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      category={categories.find((c) => c.id === product.categoryId)}
                      language={language}
                      inCart={cartIds.has(product.id)}
                      onView={(slug) => navigate({ name: 'product', slug })}
                      onAddToCart={handleAddToCart}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* 10 Product Categories */}
            <section className="bg-[#F7F9FC] border-t border-b border-[#E4EAF2] py-20">
              <div className="mx-auto max-w-6xl px-6 space-y-10">
                <div className="max-w-xl">
                  <h2 className="text-2xl sm:text-3xl font-semibold text-[#071426]">{t.categoriesHeading}</h2>
                  <p className="mt-1.5 text-sm text-[#4B5B72]">{t.categoriesSub}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => navigate({ name: 'shop', category: cat.slug, collection: '' })}
                      className="group text-left bg-white border border-[#E4EAF2] p-5 hover:border-[#268BFF] transition-colors cursor-pointer flex flex-col justify-between min-h-[128px]"
                    >
                      <div>
                        <div className="text-sm font-semibold text-[#071426] group-hover:text-[#268BFF] transition-colors">
                          {language === 'hi' ? cat.nameHi : cat.nameEn}
                        </div>
                        <p className="mt-1.5 text-xs text-[#6A7A90] leading-relaxed line-clamp-2">
                          {language === 'hi' ? cat.descriptionHi : cat.descriptionEn}
                        </p>
                      </div>
                      <div className="mt-4 text-xs font-mono text-[#6A7A90] tabular-nums">
                        {cat.productCount || 0} {cat.productCount === 1 ? 'asset' : 'assets'}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Special Collection Banner & Bundles */}
            <section className="mx-auto max-w-6xl px-6 py-20 space-y-10">
              <div className="bg-[#071426] text-white p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
                <div className="max-w-xl space-y-3">
                  <div className="text-xs font-medium text-[#64B2FF]">{t.bundlesHeading}</div>
                  <h2 className="text-2xl sm:text-3xl font-semibold text-white">
                    {settings?.featuredCollectionTitle || 'Founder Launch Collection'}
                  </h2>
                  <p className="text-sm text-white/75 leading-relaxed">
                    {settings?.featuredCollectionDescription ||
                      'Combine strategy playbooks, pitch decks, financial sheets, and web kits built to work as one cohesive launch stack.'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => navigate({ name: 'shop', category: 'all', collection: 'founder-launch' })}
                    className="px-6 py-3 bg-[#268BFF] text-white text-sm font-medium hover:bg-[#1474E6] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Explore Collection
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate({ name: 'shop', category: 'all', collection: 'bundles' })}
                    className="px-6 py-3 border border-white/25 text-white text-sm font-medium hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    View Bundles
                  </button>
                </div>
              </div>

              {/* Honest Real-Data Best Sellers & Verified Reviews */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pt-6">
                <div className="border border-[#E4EAF2] bg-white p-7 space-y-4">
                  <h3 className="text-lg font-semibold text-[#071426]">{t.bestSellersHeading}</h3>
                  {storefront && storefront.bestSellers.length > 0 ? (
                    <ul className="divide-y divide-[#E4EAF2]">
                      {storefront.bestSellers.map((prod) => (
                        <li key={prod.id} className="py-3 flex items-center justify-between gap-4">
                          <button
                            type="button"
                            onClick={() => navigate({ name: 'product', slug: prod.slug })}
                            className="text-sm font-medium text-[#071426] hover:text-[#268BFF] cursor-pointer text-left"
                          >
                            {language === 'hi' && prod.titleHi ? prod.titleHi : prod.title}
                          </button>
                          <span className="text-xs font-mono text-[#6A7A90] tabular-nums shrink-0">
                            {prod.salesCount} verified orders
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-[#4B5B72] leading-relaxed">{t.bestSellersEmpty}</p>
                  )}
                </div>

                <div className="border border-[#E4EAF2] bg-white p-7 space-y-4">
                  <h3 className="text-lg font-semibold text-[#071426]">{t.reviewsHeading}</h3>
                  {storefront && storefront.verifiedReviews.length > 0 ? (
                    <ul className="divide-y divide-[#E4EAF2]">
                      {storefront.verifiedReviews.slice(0, 3).map((rev) => (
                        <li key={rev.id} className="py-3 space-y-1">
                          <div className="text-xs text-[#6A7A90]">
                            {rev.authorName} · {rev.rating}/5 · Verified Buyer
                          </div>
                          <div className="text-sm font-medium text-[#071426]">{rev.title}</div>
                          <p className="text-xs text-[#4B5B72] line-clamp-2">{rev.comment}</p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-[#4B5B72] leading-relaxed">{t.reviewsEmpty}</p>
                  )}
                </div>
              </div>
            </section>

            {/* Newsletter */}
            <section className="bg-[#F7F9FC] border-t border-[#E4EAF2] py-16">
              <div className="mx-auto max-w-6xl px-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="max-w-md space-y-1.5">
                  <h2 className="text-xl font-semibold text-[#071426]">{t.newsletterHeading}</h2>
                  <p className="text-sm text-[#4B5B72]">{t.newsletterSub}</p>
                </div>

                {newsletterDone ? (
                  <p className="text-sm font-medium text-[#1474E6]">{t.subscribedMsg}</p>
                ) : (
                  <form onSubmit={handleNewsletterSubmit} className="w-full max-w-md space-y-1.5">
                    <div className="flex gap-2">
                      <input
                        type="email"
                        required
                        value={newsletterEmail}
                        onChange={(e) => setNewsletterEmail(e.target.value)}
                        placeholder="you@company.com"
                        className="flex-1 px-4 py-2.5 text-sm bg-white border border-[#E4EAF2] text-[#071426] focus-ring"
                      />
                      <button
                        type="submit"
                        className="px-5 py-2.5 text-sm font-medium bg-[#071426] text-white hover:bg-[#268BFF] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {t.subscribe}
                      </button>
                    </div>
                    {newsletterError && <p className="text-xs text-red-700">{newsletterError}</p>}
                  </form>
                )}
              </div>
            </section>
          </div>
        )}

        {view.name === 'shop' && (
          <div className="mx-auto max-w-6xl px-6 py-12 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E4EAF2] pb-6">
              <div>
                <h1 className="text-3xl font-semibold text-[#071426]">Digital Catalog</h1>
                <p className="mt-1 text-sm text-[#4B5B72] tabular-nums">
                  Showing {filteredProducts.length} of {allProducts.length} curated assets
                  {selectedCollection ? ` · Collection: ${selectedCollection}` : ''}
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <div className="relative">
                  <Search className="h-4 w-4 text-[#6A7A90] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search catalog…"
                    className="pl-9 pr-3 py-2 text-sm border border-[#E4EAF2] bg-white w-56 focus-ring"
                  />
                </div>
                <select
                  value={selectedPrice}
                  onChange={(e) => setSelectedPrice(e.target.value)}
                  className="px-3 py-2 text-sm border border-[#E4EAF2] bg-white text-[#071426] focus-ring"
                  aria-label="Filter by price"
                >
                  <option value="all">{t.priceAll}</option>
                  <option value="free">{t.priceFree}</option>
                  <option value="under-500">{t.priceUnder500}</option>
                  <option value="500-1000">{t.price500to1000}</option>
                  <option value="over-1000">{t.priceOver1000}</option>
                </select>
                <select
                  value={selectedSort}
                  onChange={(e) => setSelectedSort(e.target.value)}
                  className="px-3 py-2 text-sm border border-[#E4EAF2] bg-white text-[#071426] focus-ring"
                  aria-label="Sort products"
                >
                  <option value="featured">{t.sortFeatured}</option>
                  <option value="newest">{t.sortNewest}</option>
                  <option value="price-asc">{t.sortPriceAsc}</option>
                  <option value="price-desc">{t.sortPriceDesc}</option>
                  <option value="bestselling">{t.sortBestselling}</option>
                </select>
              </div>
            </div>

            {/* Interactive Category Filter Buttons */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setSelectedCollection('');
                }}
                className={`px-3.5 py-1.5 text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  selectedCategory === 'all' && !selectedCollection
                    ? 'bg-[#071426] text-white border-[#071426]'
                    : 'bg-white text-[#4B5B72] border-[#E4EAF2] hover:border-[#071426]'
                }`}
              >
                {t.allCategories}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat.slug);
                    setSelectedCollection('');
                  }}
                  className={`px-3.5 py-1.5 text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    selectedCategory === cat.slug
                      ? 'bg-[#071426] text-white border-[#071426]'
                      : 'bg-white text-[#4B5B72] border-[#E4EAF2] hover:border-[#071426]'
                  }`}
                >
                  {language === 'hi' ? cat.nameHi : cat.nameEn}
                </button>
              ))}
            </div>

            {filteredProducts.length === 0 ? (
              <div className="py-20 text-center border border-[#E4EAF2] bg-[#F7F9FC] space-y-3">
                <p className="text-sm text-[#4B5B72]">No digital products match your current filter selection.</p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setSelectedPrice('all');
                    setSelectedCollection('');
                    setSearchQuery('');
                  }}
                  className="px-4 py-2 text-xs font-medium bg-[#071426] text-white cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    category={categories.find((c) => c.id === product.categoryId)}
                    language={language}
                    inCart={cartIds.has(product.id)}
                    onView={(slug) => navigate({ name: 'product', slug })}
                    onAddToCart={handleAddToCart}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {view.name === 'product' && (
          <ProductDetailView
            slug={view.slug}
            language={language}
            categories={categories}
            user={user}
            cartIds={cartIds}
            onBack={() => navigate({ name: 'shop' })}
            onViewProduct={(slug) => navigate({ name: 'product', slug })}
            onAddToCart={handleAddToCart}
            onRequireSignIn={() => navigate({ name: 'account' })}
            onNotify={notify}
          />
        )}

        {view.name === 'account' && (
          <AccountView
            language={language}
            user={user}
            onAuthSuccess={(_token, profile) => setUser(profile)}
            onSignOut={handleSignOut}
            onLanguageChange={setLanguage}
            onNotify={notify}
          />
        )}

        {view.name === 'admin' && (
          <AdminDashboard
            user={user}
            onAdminAuthSuccess={(_token, profile) => setUser(profile)}
            onSignOut={handleSignOut}
            onStoreChanged={loadStoreData}
            onNotify={notify}
          />
        )}

        {view.name === 'legal' && (
          <LegalPages
            page={view.page}
            supportEmail={settings?.supportEmail || 'support@abhimandigital.store'}
            onNavigate={(page) => navigate({ name: 'legal', page })}
          />
        )}
      </main>

      {/* Deep Navy Footer */}
      <footer className="bg-[#071426] text-white border-t border-[#1B3152]">
        <div className="mx-auto max-w-6xl px-6 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-3">
            <div className="text-sm font-bold tracking-tight">ABHIMAN DIGITAL STORE</div>
            <p className="text-xs text-white/65 leading-relaxed">
              {t.tagline} A division of ABHIMAN AI GROUP. Digital commerce built for India and international teams.
            </p>
            <div className="pt-1 flex items-center gap-4 text-xs">
              <button
                type="button"
                onClick={() => setLanguage((l) => (l === 'en' ? 'hi' : 'en'))}
                className="text-[#64B2FF] hover:text-white cursor-pointer"
              >
                Language: {language === 'en' ? 'English / हिन्दी' : 'हिन्दी / English'}
              </button>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="font-semibold text-white">{t.storeHeading}</div>
            <ul className="space-y-2 text-white/65">
              <li>
                <button type="button" onClick={() => navigate({ name: 'shop', category: 'all', collection: '' })} className="hover:text-white cursor-pointer">
                  All Products
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ name: 'shop', category: 'all', collection: 'free-resources' })} className="hover:text-white cursor-pointer">
                  Free Resources
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ name: 'shop', category: 'all', collection: 'bundles' })} className="hover:text-white cursor-pointer">
                  Bundles & Collections
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ name: 'account' })} className="hover:text-white cursor-pointer">
                  Customer Account
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="font-semibold text-white">{t.companyHeading}</div>
            <ul className="space-y-2 text-white/65">
              <li>
                <button type="button" onClick={() => navigate({ name: 'legal', page: 'about' })} className="hover:text-white cursor-pointer">
                  About Us
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ name: 'legal', page: 'contact' })} className="hover:text-white cursor-pointer">
                  Contact Us
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ name: 'legal', page: 'faq' })} className="hover:text-white cursor-pointer">
                  FAQ
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ name: 'admin' })} className="hover:text-white cursor-pointer">
                  Admin Console
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="font-semibold text-white">{t.legalHeading}</div>
            <ul className="space-y-2 text-white/65">
              <li>
                <button type="button" onClick={() => navigate({ name: 'legal', page: 'privacy' })} className="hover:text-white cursor-pointer">
                  Privacy Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ name: 'legal', page: 'terms' })} className="hover:text-white cursor-pointer">
                  Terms & Conditions
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ name: 'legal', page: 'refund' })} className="hover:text-white cursor-pointer">
                  Refund Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ name: 'legal', page: 'license' })} className="hover:text-white cursor-pointer">
                  License Policy
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-[#1B3152]">
          <div className="mx-auto max-w-6xl px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-white/55">
            <span>{t.copyright}</span>
            <span>Currency: INR (₹) · {storefront?.paymentMode === 'live' ? 'Live Gateway' : 'Test Mode Active'}</span>
          </div>
        </div>
      </footer>

      <CartDrawer
        isOpen={cartOpen}
        language={language}
        gstPercentage={settings?.gstPercentage ?? 18}
        paymentMode={storefront?.paymentMode ?? 'test'}
        cart={cart}
        products={allProducts}
        user={user}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemove={handleRemoveFromCart}
        onClearCart={() => setCart([])}
        onRequireSignIn={() => navigate({ name: 'account' })}
        onOrderCompleted={(order) => {
          setCartOpen(false);
          setCompletedOrder(order);
          loadStoreData();
          notify(`Order ${order.orderNumber} verified. Downloads unlocked.`);
        }}
      />

      {completedOrder && (
        <InvoiceModal
          order={completedOrder}
          onClose={() => {
            setCompletedOrder(null);
            navigate({ name: 'account' });
          }}
        />
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 bg-[#071426] text-white text-xs font-medium shadow-xl border border-[#1B3152] whitespace-nowrap max-w-[90vw] truncate"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
