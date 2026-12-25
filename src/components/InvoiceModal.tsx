import { Download, Printer, X } from 'lucide-react';
import type { Order } from '../shared/types.ts';
import { formatInrExact } from '../lib/i18n.ts';

interface InvoiceModalProps {
  order: Order;
  onClose: () => void;
}

export function InvoiceModal({ order, onClose }: InvoiceModalProps) {
  const handleDownloadTextReceipt = () => {
    const lines = [
      'ABHIMAN DIGITAL STORE — ORDER RECEIPT',
      'Parent Company: ABHIMAN AI GROUP',
      '--------------------------------------------------',
      `Order Number: ${order.orderNumber}`,
      `Date: ${new Date(order.createdAt).toLocaleString('en-IN')}`,
      `Status: ${order.status.toUpperCase()} (${order.paymentMode.toUpperCase()})`,
      `Customer: ${order.customerName} <${order.customerEmail}>`,
      order.gatewayPaymentId ? `Payment Reference: ${order.gatewayPaymentId}` : '',
      '--------------------------------------------------',
      'ITEMS:',
      ...order.items.map(
        (item) =>
          `- ${item.productTitle} x${item.quantity} | ${formatInrExact(item.unitPriceInr * item.quantity)} | ${item.licenseType}`,
      ),
      '--------------------------------------------------',
      `Subtotal: ${formatInrExact(order.subtotalInr)}`,
      order.discountInr > 0 ? `Discount (${order.couponCode || ''}): -${formatInrExact(order.discountInr)}` : '',
      `GST: ${formatInrExact(order.taxInr)}`,
      `TOTAL: ${formatInrExact(order.totalInr)} INR`,
      '--------------------------------------------------',
      'Signature Verified: ' + (order.signatureVerified ? 'YES' : 'NO'),
      'This receipt confirms digital delivery authorization.',
    ].filter(Boolean);

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${order.orderNumber}-receipt.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#071426]/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Invoice ${order.orderNumber}`}
    >
      <div className="w-full max-w-2xl bg-white border border-[#E4EAF2] shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4EAF2]">
          <div>
            <h2 className="text-base font-semibold text-[#071426]">Order Invoice · {order.orderNumber}</h2>
            <p className="text-xs text-[#6A7A90]">ABHIMAN DIGITAL STORE · ABHIMAN AI GROUP</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#4B5B72] hover:text-[#071426] cursor-pointer focus-ring"
            aria-label="Close invoice"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-xs text-[#6A7A90]">Billed To</div>
              <div className="mt-1 font-medium text-[#071426]">{order.customerName}</div>
              <div className="text-[#4B5B72]">{order.customerEmail}</div>
            </div>
            <div className="sm:text-right">
              <div className="text-xs text-[#6A7A90]">Order Details</div>
              <div className="mt-1 font-mono text-xs text-[#071426] tabular-nums">
                {new Date(order.createdAt).toLocaleString('en-IN')}
              </div>
              <div className="mt-1 text-xs text-[#4B5B72]">
                Status: <span className="font-semibold text-[#071426] uppercase">{order.status}</span> ·{' '}
                {order.paymentMode === 'test'
                  ? 'Test Mode Transaction'
                  : order.paymentMode === 'free'
                    ? 'Complimentary Order'
                    : 'Verified Payment'}
              </div>
            </div>
          </div>

          <div className="border-t border-b border-[#E4EAF2] divide-y divide-[#E4EAF2]">
            {order.items.map((item) => (
              <div key={item.id} className="py-3 flex items-start justify-between gap-4 text-sm">
                <div>
                  <div className="font-medium text-[#071426]">{item.productTitle}</div>
                  <div className="text-xs text-[#6A7A90]">
                    {item.licenseType} · Qty {item.quantity} · {item.fileFormat}
                  </div>
                </div>
                <div className="font-mono tabular-nums text-[#071426]">
                  {formatInrExact(item.unitPriceInr * item.quantity)}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2 text-sm sm:ml-auto sm:w-64 tabular-nums">
            <div className="flex justify-between text-[#4B5B72]">
              <span>Subtotal</span>
              <span className="font-mono">{formatInrExact(order.subtotalInr)}</span>
            </div>
            {order.discountInr > 0 && (
              <div className="flex justify-between text-[#1474E6]">
                <span>Discount ({order.couponCode})</span>
                <span className="font-mono">-{formatInrExact(order.discountInr)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#4B5B72]">
              <span>GST</span>
              <span className="font-mono">{formatInrExact(order.taxInr)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#E4EAF2] text-base font-semibold text-[#071426]">
              <span>Total</span>
              <span className="font-mono">{formatInrExact(order.totalInr)}</span>
            </div>
          </div>

          {order.gatewayPaymentId && (
            <div className="text-xs text-[#6A7A90] bg-[#F7F9FC] p-3 border border-[#E4EAF2]">
              Payment Reference: <span className="font-mono text-[#071426]">{order.gatewayPaymentId}</span> ·
              Server Signature Verified: <span className="font-medium text-[#071426]">{order.signatureVerified ? 'Yes' : 'Pending'}</span>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-[#E4EAF2] bg-[#F7F9FC] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#E4EAF2] bg-white text-[#071426] hover:border-[#071426] transition-colors cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Receipt
          </button>
          <button
            type="button"
            onClick={handleDownloadTextReceipt}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#071426] text-white hover:bg-[#268BFF] transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Download Invoice
          </button>
        </div>
      </div>
    </div>
  );
}
