import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';

export type LegalPageKey = 'about' | 'contact' | 'privacy' | 'terms' | 'refund' | 'license' | 'faq';

interface LegalPagesProps {
  page: LegalPageKey;
  supportEmail: string;
  onNavigate: (page: LegalPageKey) => void;
}

const FAQ_ITEMS = [
  {
    q: 'How do I access my digital products after checkout?',
    a: 'Once payment is confirmed server-side, every purchased asset unlocks inside your Account page under Orders. Clicking Secure Download generates a temporary signed link valid for 15 minutes.',
  },
  {
    q: 'What payment currency and methods are supported?',
    a: 'All pricing is currently listed in Indian Rupees (INR ₹) with GST transparently itemized at checkout. The platform is architected to support Razorpay-compatible UPI, cards, and netbanking through an approved merchant account.',
  },
  {
    q: 'Can I use templates and prompts for commercial projects?',
    a: 'Yes, most products include a Single Commercial or Extended Commercial license permitting business and client usage. Redistribution, sublicensing, or reselling the raw source files is prohibited.',
  },
  {
    q: 'Why do download links expire after 15 minutes?',
    a: 'Expiring links protect paid files against unauthorized sharing. You can always generate a fresh link from your Account page up to the order item download limit.',
  },
  {
    q: 'Do you accept refunds on digital downloads?',
    a: 'Because digital files are delivered instantaneously and cannot be returned, refunds are generally granted only for verified duplicate charges, corrupt unreadable files, or billing errors. See our Refund Policy for details.',
  },
];

export function LegalPages({ page, supportEmail, onNavigate }: LegalPagesProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    setSubmitting(true);
    try {
      await apiRequest('/api/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, subject, message }),
      });
      setStatusMsg('Message received. Our support team will respond to your email.');
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
      <aside className="md:col-span-3 space-y-1">
        {(
          [
            ['about', 'About Us'],
            ['contact', 'Contact Us'],
            ['faq', 'FAQ'],
            ['privacy', 'Privacy Policy'],
            ['terms', 'Terms & Conditions'],
            ['refund', 'Refund Policy'],
            ['license', 'License Policy'],
          ] as Array<[LegalPageKey, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => onNavigate(key)}
            className={`w-full text-left px-3 py-2 text-sm transition-colors cursor-pointer ${
              page === key
                ? 'bg-[#EEF5FF] text-[#1474E6] font-medium'
                : 'text-[#4B5B72] hover:text-[#071426] hover:bg-[#F7F9FC]'
            }`}
          >
            {label}
          </button>
        ))}
      </aside>

      <article className="md:col-span-9 space-y-6 text-[#4B5B72] leading-[1.7] text-[15px]">
        {page === 'about' && (
          <>
            <div className="space-y-2 border-b border-[#E4EAF2] pb-6">
              <div className="text-xs font-medium text-[#268BFF]">ABHIMAN AI GROUP</div>
              <h1 className="text-3xl font-semibold text-[#071426]">About ABHIMAN DIGITAL STORE</h1>
            </div>
            <p>
              ABHIMAN DIGITAL STORE is the flagship digital commerce platform of ABHIMAN AI GROUP, built in India for
              founders, creators, educators, and software teams across the globe.
            </p>
            <p>
              Our catalog focuses on practical, well-structured digital systems—playbooks, Canva and Notion workspaces,
              tested AI prompt workflows, GST-ready spreadsheets, presentation systems, and modern web kits. Every item
              is authored with clean documentation, transparent licensing, and secure instant delivery.
            </p>
            <p>
              We believe in honest commerce: zero fabricated sales counts, zero synthetic reviews, transparent INR
              pricing, and server-verified digital asset protection.
            </p>
          </>
        )}

        {page === 'contact' && (
          <>
            <div className="space-y-2 border-b border-[#E4EAF2] pb-6">
              <div className="text-xs font-medium text-[#268BFF]">Support & Partnerships</div>
              <h1 className="text-3xl font-semibold text-[#071426]">Contact Us</h1>
              <p className="text-sm text-[#6A7A90]">Direct email: {supportEmail}</p>
            </div>
            <form onSubmit={handleContactSubmit} className="space-y-4 max-w-xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#071426] mb-1.5">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E4EAF2] text-[#071426] focus-ring"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#071426] mb-1.5">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E4EAF2] text-[#071426] focus-ring"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#071426] mb-1.5">Subject</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E4EAF2] text-[#071426] focus-ring"
                  placeholder="Order inquiry, licensing question, or download reset"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#071426] mb-1.5">Message</label>
                <textarea
                  required
                  rows={5}
                  minLength={10}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E4EAF2] text-[#071426] focus-ring"
                />
              </div>
              {errorMsg && <div className="text-xs text-red-700 bg-red-50 border border-red-200 p-3">{errorMsg}</div>}
              {statusMsg && <div className="text-xs text-[#1474E6] bg-[#EEF5FF] border border-[#BFD8FF] p-3">{statusMsg}</div>}
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 text-sm font-medium bg-[#071426] text-white hover:bg-[#268BFF] transition-colors cursor-pointer"
              >
                {submitting ? 'Sending…' : 'Send Message'}
              </button>
            </form>
          </>
        )}

        {page === 'faq' && (
          <>
            <h1 className="text-3xl font-semibold text-[#071426] border-b border-[#E4EAF2] pb-6">
              Frequently Asked Questions
            </h1>
            <div className="divide-y divide-[#E4EAF2] border-b border-[#E4EAF2]">
              {FAQ_ITEMS.map((item, idx) => (
                <div key={item.q} className="py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 text-left text-[15px] font-medium text-[#071426] cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-[#6A7A90] transition-transform shrink-0 ${
                        openFaq === idx ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {openFaq === idx && <p className="mt-3 text-sm text-[#4B5B72] leading-relaxed">{item.a}</p>}
                </div>
              ))}
            </div>
          </>
        )}

        {page === 'privacy' && (
          <>
            <h1 className="text-3xl font-semibold text-[#071426] border-b border-[#E4EAF2] pb-6">Privacy Policy</h1>
            <p>
              We collect only the information required to create your customer account, process digital orders, issue GST
              invoices, verify download authorizations, and respond to support requests.
            </p>
            <p>
              Passwords are stored solely as salted cryptographic hashes. We never store payment card numbers, CVVs, or
              banking credentials on our servers. All payment processing is delegated to approved gateway partners.
            </p>
            <p>
              Download links expire automatically after 15 minutes and are audited against your account to prevent
              unauthorized file redistribution.
            </p>
          </>
        )}

        {page === 'terms' && (
          <>
            <h1 className="text-3xl font-semibold text-[#071426] border-b border-[#E4EAF2] pb-6">
              Terms and Conditions
            </h1>
            <p>
              By purchasing or downloading resources from ABHIMAN DIGITAL STORE (a division of ABHIMAN AI GROUP), you
              agree to abide by the applicable product license terms and refrain from redistributing, sharing login
              credentials, or reselling raw source files.
            </p>
            <p>
              Prices are stated in Indian Rupees (INR ₹) with applicable GST calculated on the server at checkout.
              Orders placed during test mode are clearly labeled and do not charge real funds.
            </p>
          </>
        )}

        {page === 'refund' && (
          <>
            <h1 className="text-3xl font-semibold text-[#071426] border-b border-[#E4EAF2] pb-6">Refund Policy</h1>
            <p>
              Because digital goods are delivered immediately as downloadable files, completed orders are generally
              non-refundable once download access has been granted.
            </p>
            <p>
              Exceptions apply if you experienced a duplicate verified payment, received a corrupted or unusable file
              that our team cannot resolve within 5 business days, or encountered a billing discrepancy. Contact{' '}
              <strong className="text-[#071426]">{supportEmail}</strong> with your order number for review.
            </p>
          </>
        )}

        {page === 'license' && (
          <>
            <h1 className="text-3xl font-semibold text-[#071426] border-b border-[#E4EAF2] pb-6">
              Digital Product License Policy
            </h1>
            <p>
              Each product detail page specifies its included license tier: Free Standard, Educational Open, Single
              Commercial, Team Internal, or Extended Commercial.
            </p>
            <p>
              All licenses prohibit repackaging, reselling, uploading to public file-sharing repositories, or claiming
              authorship of original ABHIMAN AI GROUP assets.
            </p>
          </>
        )}
      </article>
    </div>
  );
}
