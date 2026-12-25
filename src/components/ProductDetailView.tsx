import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Download, Share2, ShieldCheck } from 'lucide-react';
import type { Category, Language, Product, Review, UserProfile } from '../shared/types.ts';
import { COPY, formatInr, formatInrExact } from '../lib/i18n.ts';
import { apiRequest } from '../lib/api.ts';
import { ProductArtwork } from './ProductArtwork.tsx';
import { ProductCard } from './ProductCard.tsx';

interface ProductDetailViewProps {
  slug: string;
  language: Language;
  categories: Category[];
  user: UserProfile | null;
  cartIds: Set<string>;
  onBack: () => void;
  onViewProduct: (slug: string) => void;
  onAddToCart: (product: Product) => void;
  onRequireSignIn: () => void;
  onNotify: (msg: string) => void;
}

export function ProductDetailView({
  slug,
  language,
  categories,
  user,
  cartIds,
  onBack,
  onViewProduct,
  onAddToCart,
  onRequireSignIn,
  onNotify,
}: ProductDetailViewProps) {
  const t = COPY[language];
  const [product, setProduct] = useState<Product | null>(null);
  const [category, setCategory] = useState<Category | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewMsg, setReviewMsg] = useState('');
  const [reviewErr, setReviewErr] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    apiRequest<{ product: Product; category: Category | null; related: Product[]; reviews: Review[] }>(
      `/api/products/${encodeURIComponent(slug)}`,
    )
      .then((res) => {
        if (!active) return;
        setProduct(res.product);
        setCategory(res.category);
        setRelated(res.related);
        setReviews(res.reviews);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load product.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const handleInstantFreeDownload = async () => {
    if (!product) return;
    if (!user) {
      onRequireSignIn();
      return;
    }
    try {
      const res = await apiRequest<{ downloadUrl: string; fileName: string }>('/api/downloads/token', {
        method: 'POST',
        body: JSON.stringify({ productId: product.id }),
      });
      const a = document.createElement('a');
      a.href = res.downloadUrl;
      a.download = res.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      onNotify(`Download started: ${res.fileName}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Download unavailable.');
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      onNotify('Product link copied to clipboard.');
    } catch {
      onNotify('Share URL ready in your browser address bar.');
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setReviewErr('');
    setReviewMsg('');
    setSubmittingReview(true);
    try {
      const res = await apiRequest<{ review: Review }>(`/api/products/${encodeURIComponent(product.id)}/reviews`, {
        method: 'POST',
        body: JSON.stringify({ rating: reviewRating, title: reviewTitle, comment: reviewComment }),
      });
      setReviews((prev) => [res.review, ...prev]);
      setReviewTitle('');
      setReviewComment('');
      setReviewMsg('Thank you. Your verified review is now published.');
    } catch (err) {
      setReviewErr(err instanceof Error ? err.message : 'Could not publish review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 aspect-[4/3] bg-[#EEF2F7] animate-pulse" />
          <div className="lg:col-span-5 space-y-4">
            <div className="h-6 w-1/3 bg-[#EEF2F7]" />
            <div className="h-10 w-3/4 bg-[#EEF2F7]" />
            <div className="h-24 w-full bg-[#EEF2F7]" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-20 text-center space-y-4">
        <p className="text-base text-[#4B5B72]">{error || 'Product not found.'}</p>
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 bg-[#071426] text-white text-sm font-medium cursor-pointer"
        >
          Return to Catalog
        </button>
      </div>
    );
  }

  const title = language === 'hi' && product.titleHi ? product.titleHi : product.title;
  const description = language === 'hi' && product.descriptionHi ? product.descriptionHi : product.description;

  return (
    <div className="mx-auto max-w-6xl px-6 py-12 space-y-16">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm text-[#4B5B72] hover:text-[#071426] transition-colors cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Catalog</span>
      </button>

      {/* Contiguous PDP split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:items-start">
        <div className="lg:col-span-7 space-y-8">
          <div className="border border-[#E4EAF2]">
            <ProductArtwork product={product} />
          </div>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold text-[#071426]">Overview</h2>
            <p className="text-[15px] leading-[1.7] text-[#4B5B72] max-w-[68ch]">{description}</p>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-6 border-t border-[#E4EAF2]">
            <div>
              <h3 className="text-base font-semibold text-[#071426]">Key Features</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#4B5B72]">
                {product.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-[#268BFF] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-base font-semibold text-[#071426]">What&apos;s Included</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#4B5B72]">
                {product.whatsIncluded.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-[#071426] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="pt-8 border-t border-[#E4EAF2] space-y-6">
            <div className="flex items-baseline justify-between">
              <h2 className="text-xl font-semibold text-[#071426]">{t.reviewsHeading}</h2>
              <span className="text-xs text-[#6A7A90] tabular-nums">{reviews.length} verified</span>
            </div>

            {reviews.length === 0 ? (
              <p className="text-sm text-[#4B5B72] bg-[#F7F9FC] border border-[#E4EAF2] p-5">{t.reviewsEmpty}</p>
            ) : (
              <div className="space-y-4">
                {reviews.map((rev) => (
                  <article key={rev.id} className="p-5 border border-[#E4EAF2] bg-white space-y-2">
                    <div className="flex items-center justify-between text-xs text-[#6A7A90]">
                      <span className="font-medium text-[#071426]">
                        {rev.authorName} · Verified Buyer
                      </span>
                      <span className="font-mono tabular-nums">{rev.rating} / 5</span>
                    </div>
                    <h4 className="text-sm font-semibold text-[#071426]">{rev.title}</h4>
                    <p className="text-sm text-[#4B5B72] leading-relaxed">{rev.comment}</p>
                  </article>
                ))}
              </div>
            )}

            {user && (
              <form onSubmit={handleReviewSubmit} className="p-5 border border-[#E4EAF2] bg-[#F7F9FC] space-y-3">
                <h3 className="text-sm font-semibold text-[#071426]">Write a Verified Buyer Review</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                    className="px-3 py-2 text-sm bg-white border border-[#E4EAF2]"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} / 5 Stars
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    placeholder="Short headline"
                    className="sm:col-span-2 px-3 py-2 text-sm bg-white border border-[#E4EAF2]"
                  />
                </div>
                <textarea
                  required
                  minLength={10}
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share how you used this digital asset..."
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E4EAF2]"
                />
                {reviewErr && <p className="text-xs text-red-700">{reviewErr}</p>}
                {reviewMsg && <p className="text-xs text-[#1474E6]">{reviewMsg}</p>}
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="px-4 py-2 text-xs font-medium bg-[#071426] text-white hover:bg-[#268BFF] transition-colors cursor-pointer"
                >
                  {submittingReview ? 'Submitting…' : 'Submit Review'}
                </button>
              </form>
            )}
          </section>
        </div>

        {/* Sticky Purchase Module */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 border border-[#E4EAF2] bg-white p-7 space-y-6">
          <div className="space-y-2">
            <div className="text-xs text-[#6A7A90]">
              {category ? (language === 'hi' ? category.nameHi : category.nameEn) : 'Digital Product'} ·{' '}
              {product.fileFormat}
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#071426] leading-tight">{title}</h1>
            <p className="text-sm text-[#4B5B72] leading-relaxed">{product.subtitle}</p>
          </div>

          <div className="flex items-baseline gap-3 tabular-nums pt-2">
            <span className="text-3xl font-semibold text-[#071426]">
              {product.isFree ? formatInr(0) : formatInrExact(product.priceInr)}
            </span>
            {!product.isFree && product.compareAtPriceInr && product.compareAtPriceInr > product.priceInr && (
              <span className="text-base text-[#6A7A90] line-through">
                {formatInrExact(product.compareAtPriceInr)}
              </span>
            )}
            {!product.isFree && <span className="text-xs text-[#6A7A90]">+ GST at checkout</span>}
          </div>

          <div className="space-y-3">
            {product.isFree ? (
              <button
                type="button"
                onClick={handleInstantFreeDownload}
                className="w-full py-3.5 px-5 bg-[#268BFF] text-white text-sm font-medium hover:bg-[#1474E6] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                {user ? 'Download Free Now' : 'Sign In to Download Free'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onAddToCart(product)}
                className="w-full py-3.5 px-5 bg-[#268BFF] text-white text-sm font-medium hover:bg-[#1474E6] transition-colors cursor-pointer"
              >
                {cartIds.has(product.id) ? 'Already in Bag — Add Another' : 'Add to Bag & Checkout'}
              </button>
            )}

            <button
              type="button"
              onClick={handleShare}
              className="w-full py-2.5 px-4 border border-[#E4EAF2] text-sm font-medium text-[#071426] hover:border-[#071426] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Share2 className="h-4 w-4" />
              Share Product Link
            </button>
          </div>

          <dl className="divide-y divide-[#E4EAF2] border-t border-b border-[#E4EAF2] text-sm">
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#6A7A90]">File Format</dt>
              <dd className="font-medium text-[#071426] text-right">{product.fileFormat}</dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#6A7A90]">File Size</dt>
              <dd className="font-mono text-[#071426] text-right tabular-nums">{product.fileSizeLabel}</dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#6A7A90]">Compatibility</dt>
              <dd className="text-[#071426] text-right max-w-[24ch]">{product.compatibility}</dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#6A7A90]">License</dt>
              <dd className="font-medium text-[#071426] text-right">{product.licenseType}</dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#6A7A90]">Download Limit</dt>
              <dd className="font-mono text-[#071426] text-right tabular-nums">{product.downloadLimit} downloads</dd>
            </div>
          </dl>

          <div className="flex items-start gap-2.5 text-xs text-[#4B5B72] leading-relaxed">
            <ShieldCheck className="h-4 w-4 text-[#268BFF] shrink-0 mt-0.5" />
            <span>{product.licenseSummary}</span>
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="pt-12 border-t border-[#E4EAF2] space-y-6">
          <h2 className="text-xl font-semibold text-[#071426]">Related Products</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {related.map((rel) => (
              <ProductCard
                key={rel.id}
                product={rel}
                category={categories.find((c) => c.id === rel.categoryId)}
                language={language}
                inCart={cartIds.has(rel.id)}
                onView={onViewProduct}
                onAddToCart={onAddToCart}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
