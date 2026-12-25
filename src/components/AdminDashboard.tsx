import { useCallback, useEffect, useState } from 'react';
import { LogOut, Plus, Trash2, Upload } from 'lucide-react';
import type {
  AnalyticsSummary,
  AuditLog,
  Category,
  Coupon,
  Order,
  Product,
  SiteSettings,
  UserProfile,
} from '../shared/types.ts';
import { formatInrExact } from '../lib/i18n.ts';
import { apiRequest, setAuthToken } from '../lib/api.ts';

interface ContactRow {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: string;
  createdAt: string;
}

interface AdminOverviewData {
  analytics: AnalyticsSummary;
  paymentMode: 'test' | 'live';
  products: Product[];
  categories: Category[];
  orders: Order[];
  customers: UserProfile[];
  coupons: Coupon[];
  settings: SiteSettings;
  auditLogs: AuditLog[];
  contacts: ContactRow[];
  newsletterCount: number;
}

interface AdminDashboardProps {
  user: UserProfile | null;
  onAdminAuthSuccess: (token: string, user: UserProfile) => void;
  onSignOut: () => void;
  onStoreChanged: () => void;
  onNotify: (msg: string) => void;
}

type AdminTab = 'analytics' | 'products' | 'categories' | 'orders' | 'coupons' | 'settings' | 'audit';

export function AdminDashboard({
  user,
  onAdminAuthSuccess,
  onSignOut,
  onStoreChanged,
  onNotify,
}: AdminDashboardProps) {
  const [adminStatus, setAdminStatus] = useState<'loading' | 'first_run' | 'claimed' | 'env_override'>('loading');
  const [authEmail, setAuthEmail] = useState('');
  const [authName, setAuthName] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [tab, setTab] = useState<AdminTab>('analytics');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  // Add/Edit Product state
  const [showNewProduct, setShowNewProduct] = useState(false);
  const [prodTitle, setProdTitle] = useState('');
  const [prodSubtitle, setProdSubtitle] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodCategory, setProdCategory] = useState('cat-ebooks');
  const [prodPrice, setProdPrice] = useState('499');
  const [prodFormat, setProdFormat] = useState('PDF / ZIP');
  const [prodSize, setProdSize] = useState('12 MB');
  const [prodCompat, setProdCompat] = useState('All devices');
  const [prodLicense, setProdLicense] = useState('Single Commercial License');
  const [prodFeatured, setProdFeatured] = useState(false);

  // Category state
  const [catEn, setCatEn] = useState('');
  const [catHi, setCatHi] = useState('');
  const [catDescEn, setCatDescEn] = useState('');

  // Coupon state
  const [cpnCode, setCpnCode] = useState('');
  const [cpnType, setCpnType] = useState<'percentage' | 'fixed'>('percentage');
  const [cpnValue, setCpnValue] = useState('15');
  const [cpnMin, setCpnMin] = useState('499');

  // Settings CMS state
  const [settingsDraft, setSettingsDraft] = useState<SiteSettings | null>(null);

  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';

  useEffect(() => {
    apiRequest<{ mode: 'first_run' | 'claimed' | 'env_override' }>('/api/admin/status')
      .then((res) => setAdminStatus(res.mode))
      .catch(() => setAdminStatus('claimed'));
  }, []);

  const loadOverview = useCallback(async () => {
    setLoadingData(true);
    try {
      const overview = await apiRequest<AdminOverviewData>('/api/admin/overview');
      setData(overview);
      setSettingsDraft(overview.settings);
      if (overview.categories.length > 0 && !overview.categories.some((c) => c.id === prodCategory)) {
        setProdCategory(overview.categories[0].id);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to load admin console data.');
    } finally {
      setLoadingData(false);
    }
  }, [onNotify, prodCategory]);

  useEffect(() => {
    if (isAdmin) {
      loadOverview();
    }
  }, [isAdmin, loadOverview]);

  const handleClaimOrLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      if (adminStatus === 'first_run') {
        const res = await apiRequest<{ token: string; user: UserProfile }>('/api/admin/claim', {
          method: 'POST',
          body: JSON.stringify({
            email: authEmail,
            displayName: authName,
            password: authPassword,
          }),
        });
        setAuthToken(res.token);
        onAdminAuthSuccess(res.token, res.user);
        onNotify('Administrator account claimed and locked securely.');
      } else {
        const res = await apiRequest<{ token: string; user: UserProfile }>('/api/admin/login', {
          method: 'POST',
          body: JSON.stringify({
            email: adminStatus === 'env_override' ? undefined : authEmail,
            password: authPassword,
          }),
        });
        setAuthToken(res.token);
        onAdminAuthSuccess(res.token, res.user);
        onNotify('Signed in to Admin Console.');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          title: prodTitle,
          subtitle: prodSubtitle,
          description: prodDesc,
          categoryId: prodCategory,
          priceInr: Math.max(0, Number(prodPrice) || 0),
          isFree: Number(prodPrice) === 0,
          isFeatured: prodFeatured,
          isNewArrival: true,
          fileFormat: prodFormat,
          fileSizeLabel: prodSize,
          compatibility: prodCompat,
          licenseType: prodLicense,
        }),
      });
      setProdTitle('');
      setProdSubtitle('');
      setProdDesc('');
      setProdPrice('499');
      setShowNewProduct(false);
      await loadOverview();
      onStoreChanged();
      onNotify('Product created and published.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not create product.');
    }
  };

  const handleDeleteProduct = async (id: string, title: string) => {
    try {
      await apiRequest(`/api/admin/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
      await loadOverview();
      onStoreChanged();
      onNotify(`Deleted "${title}".`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not delete product.');
    }
  };

  const handleFileUpload = (productId: string, kind: 'asset' | 'preview', file: File) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : '';
      if (!base64) return;
      try {
        const endpoint =
          kind === 'asset'
            ? `/api/admin/products/${encodeURIComponent(productId)}/upload-file`
            : `/api/admin/products/${encodeURIComponent(productId)}/upload-preview`;
        await apiRequest(endpoint, {
          method: 'POST',
          body: JSON.stringify({
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            contentBase64: base64,
          }),
        });
        await loadOverview();
        onStoreChanged();
        onNotify(kind === 'asset' ? `Private file uploaded: ${file.name}` : `Preview image uploaded: ${file.name}`);
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Upload failed.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ nameEn: catEn, nameHi: catHi, descriptionEn: catDescEn }),
      });
      setCatEn('');
      setCatHi('');
      setCatDescEn('');
      await loadOverview();
      onStoreChanged();
      onNotify('Category added.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not create category.');
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: cpnCode,
          discountType: cpnType,
          discountValue: Number(cpnValue) || 10,
          minOrderInr: Number(cpnMin) || 0,
        }),
      });
      setCpnCode('');
      await loadOverview();
      onNotify('Discount coupon created.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not create coupon.');
    }
  };

  const handleToggleCoupon = async (coupon: Coupon) => {
    try {
      await apiRequest(`/api/admin/coupons/${encodeURIComponent(coupon.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !coupon.isActive }),
      });
      await loadOverview();
      onNotify(`Coupon ${coupon.code} ${!coupon.isActive ? 'activated' : 'paused'}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update coupon.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsDraft) return;
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify(settingsDraft),
      });
      await loadOverview();
      onStoreChanged();
      onNotify('Homepage content and store settings saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save settings.');
    }
  };

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md px-6 py-20">
        <div className="border border-[#E4EAF2] bg-white p-8 space-y-6">
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-[#268BFF]">Protected Console</div>
            <h1 className="text-2xl font-semibold text-[#071426]">
              {adminStatus === 'first_run' ? 'Initial Admin Setup' : 'Administrator Sign In'}
            </h1>
            <p className="text-sm text-[#4B5B72] leading-relaxed">
              {adminStatus === 'first_run'
                ? 'Claim the primary administrator account once. This setup locks automatically after creation.'
                : adminStatus === 'env_override'
                  ? 'Enter the configured server ADMIN_PASSCODE to access store management.'
                  : 'Enter your administrator email and password to manage products, orders, and store content.'}
            </p>
          </div>

          {adminStatus === 'loading' ? (
            <p className="text-sm text-[#6A7A90]">Checking admin configuration…</p>
          ) : (
            <form onSubmit={handleClaimOrLogin} className="space-y-4">
              {adminStatus === 'first_run' && (
                <div>
                  <label className="block text-xs font-medium text-[#071426] mb-1.5">Administrator Name</label>
                  <input
                    type="text"
                    required
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E4EAF2] focus-ring"
                    placeholder="Store Owner"
                  />
                </div>
              )}

              {adminStatus !== 'env_override' && (
                <div>
                  <label className="block text-xs font-medium text-[#071426] mb-1.5">Admin Email</label>
                  <input
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E4EAF2] focus-ring"
                    placeholder="admin@abhimandigital.store"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#071426] mb-1.5">
                  {adminStatus === 'env_override' ? 'Admin Passcode' : 'Password'}
                </label>
                <input
                  type="password"
                  required
                  minLength={adminStatus === 'first_run' ? 10 : 1}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E4EAF2] focus-ring"
                  placeholder={adminStatus === 'first_run' ? 'Minimum 10 characters' : 'Enter password'}
                />
              </div>

              {authError && <div className="text-xs text-red-700 bg-red-50 border border-red-200 p-3">{authError}</div>}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full py-3 px-4 bg-[#071426] text-white text-sm font-medium hover:bg-[#268BFF] transition-colors cursor-pointer"
              >
                {authSubmitting
                  ? 'Verifying…'
                  : adminStatus === 'first_run'
                    ? 'Claim Admin Access'
                    : 'Sign In to Admin'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E4EAF2] pb-6">
        <div>
          <div className="text-xs text-[#6A7A90]">
            ABHIMAN DIGITAL STORE · {data?.paymentMode === 'live' ? 'Live Gateway' : 'Test Mode Gateway'}
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold text-[#071426]">Admin Console</h1>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#E4EAF2] text-[#4B5B72] hover:text-[#071426] hover:border-[#071426] cursor-pointer self-start"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>

      <div className="flex items-center gap-5 overflow-x-auto border-b border-[#E4EAF2] text-sm font-medium">
        {(
          [
            ['analytics', 'Analytics'],
            ['products', 'Products'],
            ['categories', 'Categories'],
            ['orders', 'Orders & Customers'],
            ['coupons', 'Coupons'],
            ['settings', 'Homepage CMS'],
            ['audit', 'Audit & Inbox'],
          ] as Array<[AdminTab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`pb-3 border-b-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              tab === key ? 'border-[#268BFF] text-[#071426]' : 'border-transparent text-[#6A7A90] hover:text-[#071426]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loadingData && !data ? (
        <p className="text-sm text-[#4B5B72]">Loading store analytics and catalog…</p>
      ) : data ? (
        <>
          {tab === 'analytics' && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  ['Verified Revenue', formatInrExact(data.analytics.totalRevenueInr)],
                  ['Paid Orders', String(data.analytics.paidOrdersCount)],
                  ['Registered Customers', String(data.analytics.totalCustomersCount)],
                  ['Total Downloads', String(data.analytics.totalDownloadsCount)],
                ].map(([label, value]) => (
                  <div key={label} className="border border-[#E4EAF2] bg-white p-5">
                    <div className="text-xs text-[#6A7A90]">{label}</div>
                    <div className="mt-2 text-2xl font-semibold font-mono text-[#071426] tabular-nums">{value}</div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="border border-[#E4EAF2] bg-white p-6 space-y-4">
                  <h2 className="text-base font-semibold text-[#071426]">Top Selling Products (Real Orders)</h2>
                  {data.analytics.topSellingProducts.length === 0 ? (
                    <p className="text-sm text-[#6A7A90]">
                      No paid sales recorded yet. Verified order totals appear here automatically.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#E4EAF2] text-sm">
                      {data.analytics.topSellingProducts.map((p) => (
                        <li key={p.productId} className="py-2.5 flex justify-between gap-4 tabular-nums">
                          <span className="text-[#071426] font-medium truncate">{p.title}</span>
                          <span className="font-mono text-[#4B5B72] shrink-0">
                            {p.salesCount} sold · {formatInrExact(p.revenueInr)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="border border-[#E4EAF2] bg-white p-6 space-y-4">
                  <h2 className="text-base font-semibold text-[#071426]">Store Inventory Overview</h2>
                  <dl className="divide-y divide-[#E4EAF2] text-sm tabular-nums">
                    <div className="py-2.5 flex justify-between">
                      <dt className="text-[#6A7A90]">Catalog Products</dt>
                      <dd className="font-mono text-[#071426]">{data.analytics.totalProductsCount}</dd>
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <dt className="text-[#6A7A90]">Free Starter Products</dt>
                      <dd className="font-mono text-[#071426]">{data.analytics.freeProductsCount}</dd>
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <dt className="text-[#6A7A90]">Pending Orders</dt>
                      <dd className="font-mono text-[#071426]">{data.analytics.pendingOrdersCount}</dd>
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <dt className="text-[#6A7A90]">Newsletter Subscribers</dt>
                      <dd className="font-mono text-[#071426]">{data.newsletterCount}</dd>
                    </div>
                  </dl>
                </div>
              </div>
            </div>
          )}

          {tab === 'products' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="text-base font-semibold text-[#071426]">Manage Products ({data.products.length})</h2>
                <button
                  type="button"
                  onClick={() => setShowNewProduct((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#268BFF] text-white hover:bg-[#1474E6] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Product
                </button>
              </div>

              {showNewProduct && (
                <form onSubmit={handleCreateProduct} className="border border-[#E4EAF2] bg-[#F7F9FC] p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <input
                    required
                    placeholder="Product Title"
                    value={prodTitle}
                    onChange={(e) => setProdTitle(e.target.value)}
                    className="px-3 py-2 text-sm bg-white border border-[#E4EAF2]"
                  />
                  <select
                    value={prodCategory}
                    onChange={(e) => setProdCategory(e.target.value)}
                    className="px-3 py-2 text-sm bg-white border border-[#E4EAF2]"
                  >
                    {data.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameEn}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    placeholder="Short subtitle"
                    value={prodSubtitle}
                    onChange={(e) => setProdSubtitle(e.target.value)}
                    className="md:col-span-2 px-3 py-2 text-sm bg-white border border-[#E4EAF2]"
                  />
                  <textarea
                    required
                    rows={3}
                    placeholder="Detailed description"
                    value={prodDesc}
                    onChange={(e) => setProdDesc(e.target.value)}
                    className="md:col-span-2 px-3 py-2 text-sm bg-white border border-[#E4EAF2]"
                  />
                  <input
                    type="number"
                    min={0}
                    required
                    placeholder="Price in INR (0 for free)"
                    value={prodPrice}
                    onChange={(e) => setProdPrice(e.target.value)}
                    className="px-3 py-2 text-sm bg-white border border-[#E4EAF2]"
                  />
                  <input
                    required
                    placeholder="File Format (e.g. PDF / ZIP)"
                    value={prodFormat}
                    onChange={(e) => setProdFormat(e.target.value)}
                    className="px-3 py-2 text-sm bg-white border border-[#E4EAF2]"
                  />
                  <input
                    required
                    placeholder="File Size (e.g. 12 MB)"
                    value={prodSize}
                    onChange={(e) => setProdSize(e.target.value)}
                    className="px-3 py-2 text-sm bg-white border border-[#E4EAF2]"
                  />
                  <input
                    required
                    placeholder="Compatibility"
                    value={prodCompat}
                    onChange={(e) => setProdCompat(e.target.value)}
                    className="px-3 py-2 text-sm bg-white border border-[#E4EAF2]"
                  />
                  <input
                    required
                    placeholder="License Type"
                    value={prodLicense}
                    onChange={(e) => setProdLicense(e.target.value)}
                    className="px-3 py-2 text-sm bg-white border border-[#E4EAF2]"
                  />
                  <label className="flex items-center gap-2 text-sm text-[#071426]">
                    <input
                      type="checkbox"
                      checked={prodFeatured}
                      onChange={(e) => setProdFeatured(e.target.checked)}
                    />
                    Feature on homepage
                  </label>
                  <div className="md:col-span-2 flex gap-3">
                    <button type="submit" className="px-5 py-2 text-xs font-medium bg-[#071426] text-white cursor-pointer">
                      Publish Product
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNewProduct(false)}
                      className="px-4 py-2 text-xs border border-[#E4EAF2] bg-white text-[#4B5B72] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="border border-[#E4EAF2] bg-white overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F7F9FC] border-b border-[#E4EAF2] text-xs text-[#6A7A90]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Product</th>
                      <th className="py-3 px-4 font-medium">Price</th>
                      <th className="py-3 px-4 font-medium">Sales</th>
                      <th className="py-3 px-4 font-medium">Assets</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4EAF2]">
                    {data.products.map((prod) => (
                      <tr key={prod.id}>
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#071426]">{prod.title}</div>
                          <div className="text-xs text-[#6A7A90]">
                            {prod.fileFormat} · {prod.fileSizeLabel}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-[#071426]">
                          {prod.isFree ? 'Free' : formatInrExact(prod.priceInr)}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-[#4B5B72]">{prod.salesCount}</td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-2">
                            <label className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-[#E4EAF2] text-[#071426] hover:border-[#268BFF] cursor-pointer">
                              <Upload className="h-3 w-3" />
                              File
                              <input
                                type="file"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleFileUpload(prod.id, 'asset', f);
                                }}
                              />
                            </label>
                            <label className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-[#E4EAF2] text-[#071426] hover:border-[#268BFF] cursor-pointer">
                              <Upload className="h-3 w-3" />
                              Preview
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleFileUpload(prod.id, 'preview', f);
                                }}
                              />
                            </label>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(prod.id, prod.title)}
                            className="p-1.5 text-[#6A7A90] hover:text-red-700 cursor-pointer"
                            aria-label={`Delete ${prod.title}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'categories' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form onSubmit={handleCreateCategory} className="lg:col-span-5 border border-[#E4EAF2] bg-white p-6 space-y-4 self-start">
                <h2 className="text-base font-semibold text-[#071426]">Add New Category</h2>
                <input
                  required
                  placeholder="English Name"
                  value={catEn}
                  onChange={(e) => setCatEn(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E4EAF2]"
                />
                <input
                  required
                  placeholder="Hindi Name (हिन्दी नाम)"
                  value={catHi}
                  onChange={(e) => setCatHi(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E4EAF2]"
                />
                <input
                  placeholder="Short description"
                  value={catDescEn}
                  onChange={(e) => setCatDescEn(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E4EAF2]"
                />
                <button type="submit" className="px-4 py-2 text-xs font-medium bg-[#071426] text-white cursor-pointer">
                  Create Category
                </button>
              </form>
              <div className="lg:col-span-7 border border-[#E4EAF2] bg-white divide-y divide-[#E4EAF2]">
                {data.categories.map((cat) => (
                  <div key={cat.id} className="p-4 flex justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium text-[#071426]">{cat.nameEn}</div>
                      <div className="text-xs text-[#6A7A90]">{cat.nameHi} · /{cat.slug}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="space-y-8">
              <div className="border border-[#E4EAF2] bg-white overflow-x-auto">
                <div className="px-4 py-3 border-b border-[#E4EAF2] bg-[#F7F9FC] text-xs font-semibold text-[#071426]">
                  Orders ({data.orders.length})
                </div>
                {data.orders.length === 0 ? (
                  <p className="p-6 text-sm text-[#6A7A90]">No orders recorded yet.</p>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#E4EAF2] text-xs text-[#6A7A90]">
                      <tr>
                        <th className="py-2.5 px-4">Order</th>
                        <th className="py-2.5 px-4">Customer</th>
                        <th className="py-2.5 px-4">Status</th>
                        <th className="py-2.5 px-4 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4EAF2]">
                      {data.orders.map((o) => (
                        <tr key={o.id}>
                          <td className="py-2.5 px-4 font-mono text-xs">{o.orderNumber}</td>
                          <td className="py-2.5 px-4">{o.customerEmail}</td>
                          <td className="py-2.5 px-4 text-xs uppercase">{o.status} ({o.paymentMode})</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatInrExact(o.totalInr)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="border border-[#E4EAF2] bg-white overflow-x-auto">
                <div className="px-4 py-3 border-b border-[#E4EAF2] bg-[#F7F9FC] text-xs font-semibold text-[#071426]">
                  Customers ({data.customers.length})
                </div>
                {data.customers.length === 0 ? (
                  <p className="p-6 text-sm text-[#6A7A90]">No registered customers yet.</p>
                ) : (
                  <table className="w-full text-left text-sm">
                    <tbody className="divide-y divide-[#E4EAF2]">
                      {data.customers.map((c) => (
                        <tr key={c.id}>
                          <td className="py-2.5 px-4 font-medium text-[#071426]">{c.fullName}</td>
                          <td className="py-2.5 px-4 text-[#4B5B72]">{c.email}</td>
                          <td className="py-2.5 px-4 text-xs text-[#6A7A90] text-right">
                            {new Date(c.createdAt).toLocaleDateString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {tab === 'coupons' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form onSubmit={handleCreateCoupon} className="lg:col-span-5 border border-[#E4EAF2] bg-white p-6 space-y-4 self-start">
                <h2 className="text-base font-semibold text-[#071426]">Create Discount Code</h2>
                <input
                  required
                  placeholder="Code (e.g. DIWALI20)"
                  value={cpnCode}
                  onChange={(e) => setCpnCode(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 text-sm border border-[#E4EAF2] font-mono"
                />
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={cpnType}
                    onChange={(e) => setCpnType(e.target.value as 'percentage' | 'fixed')}
                    className="px-3 py-2 text-sm border border-[#E4EAF2] bg-white"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed (₹)</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    required
                    value={cpnValue}
                    onChange={(e) => setCpnValue(e.target.value)}
                    className="px-3 py-2 text-sm border border-[#E4EAF2]"
                  />
                </div>
                <input
                  type="number"
                  min={0}
                  placeholder="Minimum order INR"
                  value={cpnMin}
                  onChange={(e) => setCpnMin(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E4EAF2]"
                />
                <button type="submit" className="px-4 py-2 text-xs font-medium bg-[#071426] text-white cursor-pointer">
                  Save Coupon
                </button>
              </form>

              <div className="lg:col-span-7 border border-[#E4EAF2] bg-white divide-y divide-[#E4EAF2]">
                {data.coupons.map((c) => (
                  <div key={c.id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-mono font-semibold text-sm text-[#071426]">{c.code}</div>
                      <div className="text-xs text-[#6A7A90] tabular-nums">
                        {c.discountType === 'percentage' ? `${c.discountValue}% off` : `₹${c.discountValue} off`} · Min ₹
                        {c.minOrderInr} · Used {c.usedCount} times
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleCoupon(c)}
                      className={`px-3 py-1.5 text-xs font-medium border cursor-pointer ${
                        c.isActive
                          ? 'border-[#BFD8FF] bg-[#EEF5FF] text-[#1474E6]'
                          : 'border-[#E4EAF2] bg-white text-[#6A7A90]'
                      }`}
                    >
                      {c.isActive ? 'Active' : 'Paused'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'settings' && settingsDraft && (
            <form onSubmit={handleSaveSettings} className="max-w-2xl border border-[#E4EAF2] bg-white p-6 space-y-4">
              <h2 className="text-base font-semibold text-[#071426]">Homepage Content & Store Configuration</h2>
              <div>
                <label className="block text-xs font-medium text-[#071426] mb-1">Hero Headline (English)</label>
                <input
                  value={settingsDraft.heroTitleEn}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, heroTitleEn: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#E4EAF2]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#071426] mb-1">Hero Headline (Hindi)</label>
                <input
                  value={settingsDraft.heroTitleHi}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, heroTitleHi: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#E4EAF2]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#071426] mb-1">Hero Subtitle (English)</label>
                <textarea
                  rows={2}
                  value={settingsDraft.heroSubtitleEn}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, heroSubtitleEn: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#E4EAF2]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#071426] mb-1">Support Email</label>
                  <input
                    type="email"
                    value={settingsDraft.supportEmail}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, supportEmail: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#E4EAF2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#071426] mb-1">GST Percentage (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={28}
                    value={settingsDraft.gstPercentage}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, gstPercentage: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E4EAF2]"
                  />
                </div>
              </div>
              <button type="submit" className="px-5 py-2.5 text-sm font-medium bg-[#071426] text-white hover:bg-[#268BFF] cursor-pointer">
                Save Homepage Settings
              </button>
            </form>
          )}

          {tab === 'audit' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="border border-[#E4EAF2] bg-white p-5 space-y-3">
                <h2 className="text-base font-semibold text-[#071426]">Admin Audit Log</h2>
                {data.auditLogs.length === 0 ? (
                  <p className="text-sm text-[#6A7A90]">No audit events yet.</p>
                ) : (
                  <ul className="divide-y divide-[#E4EAF2] text-xs">
                    {data.auditLogs.map((log) => (
                      <li key={log.id} className="py-2.5 space-y-0.5">
                        <div className="font-medium text-[#071426]">{log.summary}</div>
                        <div className="text-[#6A7A90] font-mono tabular-nums">
                          {log.action} · {log.actorEmail} · {new Date(log.createdAt).toLocaleString('en-IN')}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="border border-[#E4EAF2] bg-white p-5 space-y-3">
                <h2 className="text-base font-semibold text-[#071426]">Contact Inquiries ({data.contacts.length})</h2>
                {data.contacts.length === 0 ? (
                  <p className="text-sm text-[#6A7A90]">No customer messages received yet.</p>
                ) : (
                  <ul className="divide-y divide-[#E4EAF2] text-sm">
                    {data.contacts.map((msg) => (
                      <li key={msg.id} className="py-3 space-y-1">
                        <div className="font-medium text-[#071426]">{msg.subject}</div>
                        <div className="text-xs text-[#6A7A90]">
                          {msg.name} · {msg.email}
                        </div>
                        <p className="text-xs text-[#4B5B72]">{msg.message}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
