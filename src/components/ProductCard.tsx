import { ArrowUpRight, Plus, Check } from 'lucide-react';
import type { Category, Language, Product } from '../shared/types.ts';
import { COPY, formatInr, formatInrExact } from '../lib/i18n.ts';
import { ProductArtwork } from './ProductArtwork.tsx';

interface ProductCardProps {
  product: Product;
  category?: Category;
  language: Language;
  inCart?: boolean;
  onView: (slug: string) => void;
  onAddToCart: (product: Product) => void;
}

export function ProductCard({
  product,
  category,
  language,
  inCart = false,
  onView,
  onAddToCart,
}: ProductCardProps) {
  const t = COPY[language];
  const title = language === 'hi' && product.titleHi ? product.titleHi : product.title;
  const catLabel = category ? (language === 'hi' ? category.nameHi : category.nameEn) : 'Digital';

  return (
    <article className="group flex flex-col bg-white border border-[#E4EAF2] transition-transform duration-200 ease-out hover:-translate-y-0.5 hover:border-[#C7D5E8]">
      <button
        type="button"
        onClick={() => onView(product.slug)}
        className="text-left focus-ring block w-full cursor-pointer"
        aria-label={title}
      >
        <ProductArtwork product={product} />
      </button>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center gap-2 text-xs text-[#6A7A90]">
          <span className="truncate">{catLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap shrink-0">{product.fileFormat}</span>
          {product.isBundle && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#268BFF] font-medium whitespace-nowrap shrink-0">Bundle</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => onView(product.slug)}
          className="mt-2 text-left cursor-pointer focus-ring"
        >
          <h3 className="text-[16px] font-semibold leading-snug text-[#071426] group-hover:text-[#268BFF] transition-colors">
            {title}
          </h3>
        </button>

        <p className="mt-1.5 text-sm leading-relaxed text-[#4B5B72] line-clamp-2 flex-1">
          {product.subtitle}
        </p>

        <div className="mt-5 pt-4 border-t border-[#E4EAF2] flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-[15px] font-semibold text-[#071426]">
              {product.isFree ? formatInr(0) : formatInrExact(product.priceInr)}
            </span>
            {!product.isFree && product.compareAtPriceInr && product.compareAtPriceInr > product.priceInr && (
              <span className="text-xs text-[#6A7A90] line-through">
                {formatInrExact(product.compareAtPriceInr)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onView(product.slug)}
              className="inline-flex h-9 w-9 items-center justify-center border border-[#E4EAF2] text-[#4B5B72] hover:text-[#071426] hover:border-[#071426] transition-colors cursor-pointer focus-ring"
              aria-label={t.viewDetails}
              title={t.viewDetails}
            >
              <ArrowUpRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onAddToCart(product)}
              className={`inline-flex h-9 items-center gap-1.5 px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-ring ${
                inCart
                  ? 'bg-[#EEF5FF] text-[#1474E6] border border-[#BFD8FF]'
                  : 'bg-[#071426] text-white hover:bg-[#268BFF]'
              }`}
            >
              {inCart ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              <span>{inCart ? t.addedToBag : product.isFree ? t.downloadFree : t.addToBag}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
