import { useState } from 'react';
import { Minus, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import type { CartItem, Language, Order, Product, UserProfile } from '../shared/types.ts';
import { COPY, formatInrExact } from '../lib/i18n.ts';
import { apiRequest } from '../lib/api.ts';

interface CartDrawerProps {
  isOpen: boolean;
  language: Language;
  gstPercentage: number;
  paymentMode: 'test' | 'live';
  cart: CartItem[];
  products: Product[];
  user: UserProfile | null;
  onClose: () => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemove: (productId: string) => void;
  onClearCart: () => void;
  onRequireSignIn: () => void;
  onOrderCompleted: (order: Order) => void;
}

export function CartDrawer({
  isOpen,
  language,
  gstPercentage,
  paymentMode,
  cart,
  products,
  user,
  onClose,
  onUpdateQty,
  onRemove,
  onClearCart,
  onRequireSignIn,
  onOrderCompleted,
}: CartDrawerProps) {
  const t = COPY[language];
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountInr: number } | null>(null);
  const [couponError, setCouponError] = useState('');
  const [checkoutError, setCheckoutError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [pendingOrder, setPendingOrder] = useState<Order | null>(null);

  if (!isOpen) return null;

  const lines = cart
    .map((item) => ({
      item,
      product: products.find((p) => p.id === item.productId),
    }))
    .filter((entry): entry is { item: CartItem; product: Product } => Boolean(entry.product));

  const subtotalInr = lines.reduce((sum, entry) => sum + entry.product.priceInr * entry.item.quantity, 0);
  const discountInr = appliedCoupon ? Math.min(appliedCoupon.discountInr, subtotalInr) : 0;
  const taxableInr = Math.max(0, subtotalInr - discountInr);
  const gstInr = taxableInr > 0 ? Math.round((taxableInr * gstPercentage) / 100) : 0;
  const totalInr = taxableInr + gstInr;

  const handleApplyCoupon = async () => {
    if (!couponInput.trim() || lines.length === 0) return;
    setCouponError('');
    try {
      const res = await apiRequest<{ code: string; discountInr: number }>('/api/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({
          code: couponInput.trim(),
          items: lines.map((l) => ({ productId: l.product.id, quantity: l.item.quantity })),
        }),
      });
      setAppliedCoupon({ code: res.code, discountInr: res.discountInr });
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err instanceof Error ? err.message : 'Unable to apply coupon.');
    }
  };

  const handleCreateOrder = async () => {
    if (!user) {
      onClose();
      onRequireSignIn();
      return;
    }
    setCheckoutError('');
    setIsProcessing(true);
    try {
      const res = await apiRequest<{ order: Order }>('/api/orders/create', {
        method: 'POST',
        body: JSON.stringify({
          items: lines.map((l) => ({ productId: l.product.id, quantity: l.item.quantity })),
          couponCode: appliedCoupon?.code,
        }),
      });
      if (res.order.status === 'paid') {
        onClearCart();
        setAppliedCoupon(null);
        setCouponInput('');
        setPendingOrder(null);
        onOrderCompleted(res.order);
      } else {
        setPendingOrder(res.order);
      }
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Could not initiate order.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleVerifyTestWebhook = async () => {
    if (!pendingOrder) return;
    setCheckoutError('');
    setIsProcessing(true);
    try {
      const res = await apiRequest<{ order: Order }>(
        `/api/orders/${encodeURIComponent(pendingOrder.id)}/simulate-test-webhook`,
        { method: 'POST' },
      );
      onClearCart();
      setAppliedCoupon(null);
      setCouponInput('');
      setPendingOrder(null);
      onOrderCompleted(res.order);
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Payment webhook verification failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={t.bag}>
      <button
        type="button"
        onClick={onClose}
        className="absolute inset-0 bg-[#071426]/55 backdrop-blur-xs cursor-pointer"
        aria-label="Close bag overlay"
      />

      <div className="relative z-10 w-full max-w-md bg-white h-full flex flex-col border-l border-[#E4EAF2] shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4EAF2]">
          <div className="text-base font-semibold text-[#071426]">
            {t.bag} <span className="text-[#6A7A90] font-normal tabular-nums">({lines.reduce((s, l) => s + l.item.quantity, 0)})</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#4B5B72] hover:text-[#071426] cursor-pointer focus-ring"
            aria-label="Close bag"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {pendingOrder ? (
            <div className="space-y-5">
              <div className="p-5 border border-[#BFD8FF] bg-[#F2F7FF]">
                <div className="text-xs font-semibold text-[#1474E6]">
                  {paymentMode === 'test' ? 'TEST MODE CHECKOUT' : 'AWAITING PAYMENT CONFIRMATION'}
                </div>
                <h3 className="mt-1.5 text-lg font-semibold text-[#071426]">
                  Order {pendingOrder.orderNumber} Created
                </h3>
                <p className="mt-2 text-sm text-[#4B5B72] leading-relaxed">
                  Total verified server-side: <strong className="text-[#071426] font-mono tabular-nums">{formatInrExact(pendingOrder.totalInr)}</strong>.
                  Downloads remain locked until the payment gateway webhook signature is verified on the server.
                </p>
              </div>

              {paymentMode === 'test' ? (
                <div className="space-y-3 text-sm text-[#4B5B72]">
                  <p>
                    Test mode is active until a live merchant Razorpay account is configured in environment variables.
                    You can trigger a server-side HMAC-SHA256 signed test webhook below to verify digital delivery end-to-end.
                  </p>
                  <button
                    type="button"
                    onClick={handleVerifyTestWebhook}
                    disabled={isProcessing}
                    className="w-full py-3 px-4 bg-[#268BFF] text-white text-sm font-medium hover:bg-[#1474E6] transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {isProcessing ? 'Verifying Webhook Signature…' : 'Complete Test Payment (Signed Webhook)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingOrder(null)}
                    className="w-full py-2.5 px-4 border border-[#E4EAF2] text-[#4B5B72] text-sm hover:text-[#071426] cursor-pointer"
                  >
                    Return to Bag
                  </button>
                </div>
              ) : (
                <p className="text-sm text-[#4B5B72]">
                  Complete payment using your Razorpay merchant checkout session. Once captured, your downloads unlock automatically in Account.
                </p>
              )}

              {checkoutError && <div className="text-sm text-red-700 bg-red-50 border border-red-200 p-3">{checkoutError}</div>}
            </div>
          ) : lines.length === 0 ? (
            <div className="py-16 text-center space-y-4">
              <p className="text-sm text-[#4B5B72]">{t.emptyBag}</p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 text-sm font-medium bg-[#071426] text-white hover:bg-[#268BFF] transition-colors cursor-pointer"
              >
                {t.continueShopping}
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E4EAF2]">
              {lines.map(({ item, product }) => (
                <li key={product.id} className="py-4 flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-[#071426] truncate">
                      {language === 'hi' && product.titleHi ? product.titleHi : product.title}
                    </div>
                    <div className="mt-0.5 text-xs text-[#6A7A90]">
                      {product.fileFormat} · {product.licenseType}
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="inline-flex items-center border border-[#E4EAF2]">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(product.id, -1)}
                          className="h-7 w-7 inline-flex items-center justify-center text-[#4B5B72] hover:text-[#071426] cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-7 text-center text-xs font-mono tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(product.id, 1)}
                          className="h-7 w-7 inline-flex items-center justify-center text-[#4B5B72] hover:text-[#071426] cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemove(product.id)}
                        className="text-xs text-[#6A7A90] hover:text-red-700 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>
                  </div>
                  <div className="text-sm font-mono font-semibold text-[#071426] tabular-nums shrink-0">
                    {product.isFree ? 'Free' : formatInrExact(product.priceInr * item.quantity)}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {!pendingOrder && lines.length > 0 && (
          <div className="border-t border-[#E4EAF2] px-6 py-5 bg-[#F7F9FC] space-y-4">
            <div className="space-y-1.5">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder={t.couponPlaceholder}
                  className="flex-1 px-3 py-2 text-xs bg-white border border-[#E4EAF2] text-[#071426] placeholder:text-[#6A7A90] focus-ring"
                />
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  className="px-4 py-2 text-xs font-medium bg-white border border-[#071426] text-[#071426] hover:bg-[#071426] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  {t.applyCoupon}
                </button>
              </div>
              {couponError && <p className="text-xs text-red-700">{couponError}</p>}
              {appliedCoupon && (
                <p className="text-xs text-[#1474E6]">
                  Applied <strong>{appliedCoupon.code}</strong> (−{formatInrExact(discountInr)})
                </p>
              )}
            </div>

            <div className="space-y-1.5 text-sm tabular-nums">
              <div className="flex justify-between text-[#4B5B72]">
                <span>{t.subtotal}</span>
                <span className="font-mono">{formatInrExact(subtotalInr)}</span>
              </div>
              {discountInr > 0 && (
                <div className="flex justify-between text-[#1474E6]">
                  <span>{t.discount}</span>
                  <span className="font-mono">-{formatInrExact(discountInr)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#4B5B72]">
                <span>
                  {t.gstLabel} ({gstPercentage}%)
                </span>
                <span className="font-mono">{formatInrExact(gstInr)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#E4EAF2] text-base font-semibold text-[#071426]">
                <span>{t.total}</span>
                <span className="font-mono">{formatInrExact(totalInr)}</span>
              </div>
            </div>

            {!user && <p className="text-xs text-[#4B5B72]">{t.signInRequiredCheckout}</p>}
            {checkoutError && <div className="text-xs text-red-700 bg-red-50 border border-red-200 p-2.5">{checkoutError}</div>}

            <button
              type="button"
              onClick={handleCreateOrder}
              disabled={isProcessing}
              className="w-full py-3 px-4 bg-[#268BFF] text-white text-sm font-medium hover:bg-[#1474E6] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {isProcessing ? 'Preparing Order…' : user ? t.checkoutBtn : 'Sign In & Checkout'}
            </button>

            <div className="flex items-center justify-center gap-1.5 text-xs text-[#6A7A90]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#268BFF]" />
              <span>
                {paymentMode === 'test'
                  ? 'Test mode · Server-side signature verification'
                  : 'Encrypted checkout · Verified server delivery'}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
