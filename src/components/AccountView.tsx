import { useEffect, useState } from 'react';
import { Download, FileText, LogOut } from 'lucide-react';
import type { DownloadLog, Language, Order, UserProfile } from '../shared/types.ts';
import { formatInrExact } from '../lib/i18n.ts';
import { apiRequest, setAuthToken } from '../lib/api.ts';
import { InvoiceModal } from './InvoiceModal.tsx';

interface AccountViewProps {
  language: Language;
  user: UserProfile | null;
  onAuthSuccess: (token: string, user: UserProfile) => void;
  onSignOut: () => void;
  onLanguageChange: (lang: Language) => void;
  onNotify: (msg: string) => void;
}

export function AccountView({
  language,
  user,
  onAuthSuccess,
  onSignOut,
  onLanguageChange,
  onNotify,
}: AccountViewProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [authError, setAuthError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [tab, setTab] = useState<'orders' | 'downloads' | 'settings'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [downloads, setDownloads] = useState<DownloadLog[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [activeInvoice, setActiveInvoice] = useState<Order | null>(null);

  const [profileName, setProfileName] = useState(user?.fullName || '');
  const [profilePhone, setProfilePhone] = useState(user?.phone || '');
  const [profileLang, setProfileLang] = useState<Language>(user?.preferredLanguage || language);
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (!user) return;
    setProfileName(user.fullName);
    setProfilePhone(user.phone || '');
    setProfileLang(user.preferredLanguage);
    setLoadingOrders(true);
    apiRequest<{ orders: Order[]; downloads: DownloadLog[] }>('/api/account/orders')
      .then((res) => {
        setOrders(res.orders);
        setDownloads(res.downloads);
      })
      .catch((err) => onNotify(err instanceof Error ? err.message : 'Unable to load account records.'))
      .finally(() => setLoadingOrders(false));
  }, [user, onNotify]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setSubmitting(true);
    try {
      if (authMode === 'register') {
        const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ fullName, email, password, phone, preferredLanguage: language }),
        });
        setAuthToken(res.token);
        onAuthSuccess(res.token, res.user);
        onNotify('Account created successfully.');
      } else {
        const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setAuthToken(res.token);
        onAuthSuccess(res.token, res.user);
        onNotify('Signed in successfully.');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadAsset = async (orderId: string, productId: string) => {
    try {
      const res = await apiRequest<{ downloadUrl: string; fileName: string; expiresInSeconds: number }>(
        '/api/downloads/token',
        {
          method: 'POST',
          body: JSON.stringify({ orderId, productId }),
        },
      );
      const a = document.createElement('a');
      a.href = res.downloadUrl;
      a.download = res.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      onNotify(`Temporary link issued (expires in 15 min): ${res.fileName}`);
      // Refresh download counts
      const refreshed = await apiRequest<{ orders: Order[]; downloads: DownloadLog[] }>('/api/account/orders');
      setOrders(refreshed.orders);
      setDownloads(refreshed.downloads);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not authorize download.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await apiRequest<{ user: UserProfile }>('/api/account/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName: profileName, phone: profilePhone, preferredLanguage: profileLang }),
      });
      onLanguageChange(profileLang);
      onNotify('Account settings saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update settings.');
    } finally {
      setSavingProfile(false);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-6 py-20">
        <div className="border border-[#E4EAF2] bg-white p-8 space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-semibold text-[#071426]">
              {authMode === 'login' ? 'Sign In to Your Account' : 'Create Customer Account'}
            </h1>
            <p className="text-sm text-[#4B5B72]">
              Access your orders, invoices, and encrypted digital downloads securely.
            </p>
          </div>

          <div className="flex border-b border-[#E4EAF2]">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError('');
              }}
              className={`flex-1 pb-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
                authMode === 'login' ? 'border-[#268BFF] text-[#071426]' : 'border-transparent text-[#6A7A90]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setAuthError('');
              }}
              className={`flex-1 pb-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
                authMode === 'register' ? 'border-[#268BFF] text-[#071426]' : 'border-transparent text-[#6A7A90]'
              }`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authMode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#071426] mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E4EAF2] focus-ring"
                  placeholder="Aarav Sharma"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#071426] mb-1.5">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E4EAF2] focus-ring"
                placeholder="you@example.com"
              />
            </div>

            {authMode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#071426] mb-1.5">Phone (Optional)</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E4EAF2] focus-ring"
                  placeholder="+91 98XXXXXXXX"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#071426] mb-1.5">Password</label>
              <input
                type="password"
                required
                minLength={authMode === 'register' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E4EAF2] focus-ring"
                placeholder={authMode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
              />
            </div>

            {authError && <div className="text-xs text-red-700 bg-red-50 border border-red-200 p-3">{authError}</div>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 bg-[#071426] text-white text-sm font-medium hover:bg-[#268BFF] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Please wait…' : authMode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <p className="text-xs text-[#6A7A90] leading-relaxed">
            Sessions are kept strictly in browser memory with salted server-side password hashing.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-6 py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E4EAF2] pb-6">
        <div>
          <div className="text-xs text-[#6A7A90]">Customer Portal · {user.email}</div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold text-[#071426]">{user.fullName}</h1>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#E4EAF2] text-[#4B5B72] hover:text-[#071426] hover:border-[#071426] transition-colors cursor-pointer self-start"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>

      <div className="flex items-center gap-6 border-b border-[#E4EAF2] text-sm font-medium">
        {(['orders', 'downloads', 'settings'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`pb-3 border-b-2 transition-colors capitalize cursor-pointer ${
              tab === key ? 'border-[#268BFF] text-[#071426]' : 'border-transparent text-[#6A7A90] hover:text-[#071426]'
            }`}
          >
            {key === 'orders' ? `Orders (${orders.length})` : key === 'downloads' ? `Download History (${downloads.length})` : 'Account Settings'}
          </button>
        ))}
      </div>

      {tab === 'orders' && (
        <div className="space-y-4">
          {loadingOrders ? (
            <p className="text-sm text-[#4B5B72]">Loading orders…</p>
          ) : orders.length === 0 ? (
            <div className="p-10 border border-[#E4EAF2] bg-[#F7F9FC] text-center text-sm text-[#4B5B72]">
              No orders placed yet. Any free downloads or completed purchases will appear here with invoices and download links.
            </div>
          ) : (
            orders.map((order) => (
              <article key={order.id} className="border border-[#E4EAF2] bg-white p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4EAF2] pb-4">
                  <div>
                    <div className="text-sm font-semibold text-[#071426] font-mono tabular-nums">{order.orderNumber}</div>
                    <div className="text-xs text-[#6A7A90] mt-0.5">
                      {new Date(order.createdAt).toLocaleString('en-IN')} · {order.status.toUpperCase()} ·{' '}
                      {order.paymentMode === 'test' ? 'Test Mode Verified' : order.paymentMode === 'free' ? 'Free Edition' : 'Paid'}
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-base font-mono font-semibold text-[#071426] tabular-nums">
                      {formatInrExact(order.totalInr)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveInvoice(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#E4EAF2] text-[#071426] hover:border-[#071426] cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Invoice
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-[#E4EAF2]">
                  {order.items.map((item) => (
                    <div key={item.id} className="py-3 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-medium text-[#071426]">{item.productTitle}</div>
                        <div className="text-xs text-[#6A7A90] tabular-nums">
                          {item.fileFormat} · {item.downloadsUsed} / {item.downloadLimit} downloads used
                        </div>
                      </div>
                      {order.status === 'paid' ? (
                        <button
                          type="button"
                          onClick={() => handleDownloadAsset(order.id, item.productId)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#268BFF] text-white hover:bg-[#1474E6] transition-colors cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Secure Download
                        </button>
                      ) : (
                        <span className="text-xs text-[#6A7A90]">Locked pending payment verification</span>
                      )}
                    </div>
                  ))}
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {tab === 'downloads' && (
        <div className="border border-[#E4EAF2] bg-white overflow-x-auto">
          {downloads.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#4B5B72]">No files downloaded yet.</div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E4EAF2] bg-[#F7F9FC] text-xs text-[#6A7A90]">
                <tr>
                  <th className="py-3 px-4 font-medium">Product</th>
                  <th className="py-3 px-4 font-medium">File</th>
                  <th className="py-3 px-4 font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4EAF2]">
                {downloads.map((log) => (
                  <tr key={log.id}>
                    <td className="py-3 px-4 font-medium text-[#071426]">{log.productTitle}</td>
                    <td className="py-3 px-4 font-mono text-xs text-[#4B5B72]">{log.fileName}</td>
                    <td className="py-3 px-4 font-mono text-xs text-[#6A7A90] tabular-nums">
                      {new Date(log.downloadedAt).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'settings' && (
        <form onSubmit={handleSaveProfile} className="max-w-lg border border-[#E4EAF2] bg-white p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#071426] mb-1.5">Full Name</label>
            <input
              type="text"
              required
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-[#E4EAF2] focus-ring"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#071426] mb-1.5">Phone Number</label>
            <input
              type="tel"
              value={profilePhone}
              onChange={(e) => setProfilePhone(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-[#E4EAF2] focus-ring"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#071426] mb-1.5">Preferred Language</label>
            <select
              value={profileLang}
              onChange={(e) => setProfileLang(e.target.value as Language)}
              className="w-full px-3.5 py-2 text-sm border border-[#E4EAF2] bg-white focus-ring"
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="px-5 py-2.5 text-sm font-medium bg-[#071426] text-white hover:bg-[#268BFF] transition-colors cursor-pointer"
          >
            {savingProfile ? 'Saving…' : 'Save Preferences'}
          </button>
        </form>
      )}

      {activeInvoice && <InvoiceModal order={activeInvoice} onClose={() => setActiveInvoice(null)} />}
    </div>
  );
}
