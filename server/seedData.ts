import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Category, Coupon, Product, SiteSettings } from '../src/shared/types.ts';

export const IMG_EBOOK = '/src/assets/images/prod_ebook_guide_1798200763087.jpg';
export const IMG_DESIGN = '/src/assets/images/prod_design_templates_1798200764602.jpg';
export const IMG_AI = '/src/assets/images/prod_ai_workspace_1798200764980.jpg';
export const IMG_BUSINESS = '/src/assets/images/prod_business_analytics_1798200764670.jpg';
export const IMG_WEB = '/src/assets/images/prod_web_kit_1798200764297.jpg';

export interface StoredProductFile {
  id: string;
  fileName: string;
  storageKey: string;
  mimeType: string;
  byteSize: number;
  version: string;
  checksumSha256: string;
}

export interface StoredProduct extends Omit<Product, 'files'> {
  files: StoredProductFile[];
}

export const INITIAL_SITE_SETTINGS: SiteSettings = {
  heroEyebrow: 'ABHIMAN AI GROUP',
  heroTitleEn: 'Digital tools engineered for modern creators and teams.',
  heroTitleHi: 'आधुनिक रचनाकारों और टीमों के लिए निर्मित डिजिटल संसाधन।',
  heroSubtitleEn:
    'Discover precision-built e-books, Canva systems, Notion workspaces, AI prompt libraries, spreadsheets, and website kits—delivered instantly and securely in INR.',
  heroSubtitleHi:
    'ई-बुक, कैनवा टेम्पलेट्स, नोशन वर्कस्पेस, एआई प्रॉम्प्ट्स, स्प्रेडशीट्स और वेबसाइट किट — रुपये (₹) में तुरंत और सुरक्षित डाउनलोड के साथ।',
  announcementBar: 'All digital orders include instant encrypted delivery and commercial usage rights.',
  supportEmail: 'support@abhimandigital.store',
  gstPercentage: 18,
  featuredCollectionTitle: 'Founder Launch Collection',
  featuredCollectionDescription:
    'Combine strategy playbooks, pitch decks, financial sheets, and web kits built to work as one cohesive launch stack.',
};

export const INITIAL_CATEGORIES: Category[] = [
  {
    id: 'cat-ebooks',
    slug: 'ebooks-guides',
    nameEn: 'E-books & Guides',
    nameHi: 'ई-बुक और गाइड',
    descriptionEn: 'Deep-dive playbooks for founders, engineers, and independent creators.',
    descriptionHi: 'संस्थापकों, डेवलपर्स और स्वतंत्र रचनाकारों के लिए गहन गाइड।',
    displayOrder: 1,
  },
  {
    id: 'cat-canva',
    slug: 'canva-templates',
    nameEn: 'Canva Templates',
    nameHi: 'कैनवा टेम्पलेट्स',
    descriptionEn: 'Modular brand systems, carousels, and editable layouts ready for Canva.',
    descriptionHi: 'कैनवा के लिए मॉड्यूलर ब्रांड सिस्टम और संपादन योग्य लेआउट।',
    displayOrder: 2,
  },
  {
    id: 'cat-business',
    slug: 'business-templates',
    nameEn: 'Business Templates',
    nameHi: 'बिज़नेस टेम्पलेट्स',
    descriptionEn: 'SOP manuals, client onboarding kits, proposals, and contract frameworks.',
    descriptionHi: 'एसओपी मैनुअल, क्लाइंट ऑनबोर्डिंग किट, प्रस्ताव और कार्य-प्रणालियाँ।',
    displayOrder: 3,
  },
  {
    id: 'cat-notion',
    slug: 'notion-templates',
    nameEn: 'Notion Templates',
    nameHi: 'नोशन टेम्पलेट्स',
    descriptionEn: 'Connected databases for product roadmaps, CRMs, and personal knowledge.',
    descriptionHi: 'प्रोडक्ट रोडमैप, सीआरएम और व्यक्तिगत ज्ञान के लिए नोशन सिस्टम।',
    displayOrder: 4,
  },
  {
    id: 'cat-ai-prompts',
    slug: 'ai-prompts',
    nameEn: 'AI Prompts',
    nameHi: 'एआई प्रॉम्प्ट्स',
    descriptionEn: 'Structured prompt engineering workflows tested across leading language models.',
    descriptionHi: 'प्रमुख एआई मॉडल पर परीक्षित संरचित प्रॉम्प्ट वर्कफ़्लो।',
    displayOrder: 5,
  },
  {
    id: 'cat-presentations',
    slug: 'presentation-templates',
    nameEn: 'Presentation Templates',
    nameHi: 'प्रेजेंटेशन टेम्पलेट्स',
    descriptionEn: 'Investor pitch decks, executive keynote systems, and board reporting slides.',
    descriptionHi: 'निवेशक पिच डेक, कीनोट सिस्टम और बोर्ड रिपोर्टिंग स्लाइड।',
    displayOrder: 6,
  },
  {
    id: 'cat-social',
    slug: 'social-media-kits',
    nameEn: 'Social Media Kits',
    nameHi: 'सोशल मीडिया किट',
    descriptionEn: 'Cohesive launch kits for LinkedIn, Instagram, YouTube, and X.',
    descriptionHi: 'लिंक्डइन, इंस्टाग्राम, यूट्यूब और एक्स के लिए संपूर्ण लॉन्च किट।',
    displayOrder: 7,
  },
  {
    id: 'cat-excel',
    slug: 'excel-spreadsheet-templates',
    nameEn: 'Excel & Spreadsheet Templates',
    nameHi: 'एक्सेल और स्प्रेडशीट',
    descriptionEn: 'Automated GST calculators, SaaS financial models, and project trackers.',
    descriptionHi: 'जीएसटी कैलकुलेटर, वित्तीय मॉडल और प्रोजेक्ट ट्रैकिंग शीट्स।',
    displayOrder: 8,
  },
  {
    id: 'cat-education',
    slug: 'educational-resources',
    nameEn: 'Educational Resources',
    nameHi: 'शैक्षिक संसाधन',
    descriptionEn: 'Structured study guides, revision workbooks, and curriculum blueprints.',
    descriptionHi: 'संरचित अध्ययन गाइड, अभ्यास पुस्तिकाएँ और पाठ्यक्रम ब्लूप्रिंट।',
    displayOrder: 9,
  },
  {
    id: 'cat-website',
    slug: 'website-templates',
    nameEn: 'Website Templates',
    nameHi: 'वेबसाइट टेम्पलेट्स',
    descriptionEn: 'Production-ready React, Tailwind, and landing page starter architectures.',
    descriptionHi: 'आधुनिक रिएक्ट, टेलविंड और लैंडिंग पेज स्टार्टर आर्किटेक्चर।',
    displayOrder: 10,
  },
];

export const INITIAL_COUPONS: Coupon[] = [
  {
    id: 'cpn-launch15',
    code: 'LAUNCH15',
    discountType: 'percentage',
    discountValue: 15,
    minOrderInr: 499,
    maxUses: 500,
    usedCount: 0,
    isActive: true,
    expiresAt: '2027-12-31T23:59:59.000Z',
    createdAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 'cpn-abhiman200',
    code: 'ABHIMAN200',
    discountType: 'fixed',
    discountValue: 200,
    minOrderInr: 999,
    maxUses: 300,
    usedCount: 0,
    isActive: true,
    expiresAt: '2027-12-31T23:59:59.000Z',
    createdAt: '2026-12-01T00:00:00.000Z',
  },
];

interface ProductBlueprint {
  id: string;
  slug: string;
  categoryId: string;
  title: string;
  titleHi: string;
  subtitle: string;
  description: string;
  descriptionHi: string;
  priceInr: number;
  compareAtPriceInr?: number | null;
  isFree: boolean;
  isBundle: boolean;
  isFeatured: boolean;
  isNewArrival: boolean;
  collectionKey?: string | null;
  coverTheme: 'navy' | 'electric' | 'slate' | 'ice';
  imageUrl: string | null;
  fileFormat: string;
  fileSizeLabel: string;
  compatibility: string;
  licenseType: string;
  licenseSummary: string;
  features: string[];
  whatsIncluded: string[];
  downloadLimit: number;
  assetFileName: string;
  assetMimeType: string;
  assetContent: string;
}

const BLUEPRINTS: ProductBlueprint[] = [
  {
    id: 'prod-ai-playbook',
    slug: 'applied-ai-product-playbook',
    categoryId: 'cat-ebooks',
    title: 'Applied AI Product Playbook',
    titleHi: 'अप्लाइड एआई प्रोडक्ट प्लेबुक',
    subtitle: 'A 140-page architectural guide to shipping reliable digital products with modern AI.',
    description:
      'Written by the ABHIMAN AI GROUP engineering team, this guide walks through scoping high-value workflows, evaluation frameworks, latency budgets, pricing models for India and global markets, and sustainable unit economics without hype.',
    descriptionHi:
      'अभिमान एआई ग्रुप द्वारा लिखित यह विस्तृत गाइड आधुनिक एआई के साथ विश्वसनीय डिजिटल उत्पाद बनाने, मूल्यांकन प्रणाली, और मूल्य निर्धारण रणनीति को स्पष्ट रूप से समझाती है।',
    priceInr: 799,
    compareAtPriceInr: 1299,
    isFree: false,
    isBundle: false,
    isFeatured: true,
    isNewArrival: true,
    collectionKey: 'founder-launch',
    coverTheme: 'navy',
    imageUrl: IMG_EBOOK,
    fileFormat: 'MD / PDF Kit',
    fileSizeLabel: '18.4 MB',
    compatibility: 'Any PDF reader, Notion, Obsidian, iPad & Kindle',
    licenseType: 'Single Commercial License',
    licenseSummary: 'Personal and internal company use permitted. Redistribution or resale prohibited.',
    features: [
      '12 structured chapters from discovery to production monitoring',
      'Indian & international SaaS pricing benchmark matrices',
      'Security, compliance, and prompt-safety launch checklist',
      'Editable architecture decision record (ADR) worksheet',
    ],
    whatsIncluded: [
      'Full Playbook Handbook & Summary Guide',
      'Evaluation Rubric Matrix',
      'Launch Readiness Security Checklist',
      'Lifetime minor edition updates',
    ],
    downloadLimit: 10,
    assetFileName: 'abhiman-applied-ai-product-playbook-starter.md',
    assetMimeType: 'text/markdown; charset=utf-8',
    assetContent: `# Applied AI Product Playbook — ABHIMAN DIGITAL STORE\n\nPublished by ABHIMAN AI GROUP.\n\n## Table of Contents\n1. Scoping High-Leverage Workflows\n2. Data Readiness & Grounding Architecture\n3. Deterministic Guardrails & Evaluation Rubrics\n4. Pricing for India (INR) & Global Markets\n5. Security & Governance Checklist\n\n## Chapter 1 Checklist\n- Define one measurable outcome per workflow.\n- Establish baseline latency and error thresholds before launch.\n- Keep humans in the loop for irreversible financial or legal actions.\n- Validate willingness to pay with real pre-orders rather than vanity signups.\n`,
  },
  {
    id: 'prod-canva-brand-system',
    slug: 'minimalist-canva-brand-identity-system',
    categoryId: 'cat-canva',
    title: 'Minimalist Canva Brand System',
    titleHi: 'मिनिमलिस्ट कैनवा ब्रांड सिस्टम',
    subtitle: '65 modular templates covering carousels, decks, product cards, and launch announcements.',
    description:
      'Designed around crisp typographic grids and restrained accent hierarchy, this Canva suite helps agencies, studios, and SaaS founders publish cohesive marketing visuals in minutes without a dedicated design sprint.',
    descriptionHi:
      'एजेंसियों, स्टूडियो और स्टार्टअप संस्थापकों के लिए 65 संपादन योग्य कैनवा टेम्पलेट्स का एक प्रीमियम संग्रह।',
    priceInr: 649,
    compareAtPriceInr: 999,
    isFree: false,
    isBundle: false,
    isFeatured: true,
    isNewArrival: false,
    collectionKey: 'creator-studio',
    coverTheme: 'ice',
    imageUrl: IMG_DESIGN,
    fileFormat: 'CANVA / PDF Guide',
    fileSizeLabel: '12.1 MB',
    compatibility: 'Canva Free & Canva Pro, Figma reference guide included',
    licenseType: 'Commercial Client License',
    licenseSummary: 'Use for your brand and up to 5 client projects. Resale of source links prohibited.',
    features: [
      '65 precision grid-aligned layouts (1:1, 4:5, 16:9)',
      'Zero paid Canva Pro elements required',
      'Curated typography pairings for English & Hindi headlines',
      'Quick-start brand color swap documentation',
    ],
    whatsIncluded: [
      'Template Access Guide & Grid Spec JSON',
      'Typography & Color Token Reference',
      'LinkedIn & Instagram Carousel Framework',
    ],
    downloadLimit: 10,
    assetFileName: 'abhiman-canva-brand-system-spec.json',
    assetMimeType: 'application/json; charset=utf-8',
    assetContent: JSON.stringify(
      {
        brand: 'ABHIMAN DIGITAL STORE',
        asset: 'Minimalist Canva Brand System',
        version: '1.0',
        palette: { navy: '#071426', electricBlue: '#268BFF', white: '#FFFFFF', slate: '#4B5B72' },
        layouts: [
          { format: '1080x1350', name: 'Editorial Carousel Slide Set (20 layouts)' },
          { format: '1920x1080', name: 'Product Launch Banner Set (15 layouts)' },
          { format: '1200x1200', name: 'Marketplace Preview Card Set (30 layouts)' },
        ],
      },
      null,
      2,
    ),
  },
  {
    id: 'prod-ai-prompt-vault',
    slug: 'executive-ai-prompt-library',
    categoryId: 'cat-ai-prompts',
    title: 'Executive AI Prompt Library',
    titleHi: 'एग्जीक्यूटिव एआई प्रॉम्प्ट लाइब्रेरी',
    subtitle: '240 structured, variable-driven prompts for research, copy, strategy, and coding reviews.',
    description:
      'Replace ad-hoc guesswork with repeatable prompt templates featuring clear system roles, structured output schemas, constraints, and verification checkpoints across business strategy, product specs, SEO, and engineering documentation.',
    descriptionHi:
      'रिसर्च, रणनीति, कॉपीराइटिंग और कोडिंग समीक्षा के लिए 240 संरचित एवं परीक्षित एआई प्रॉम्प्ट टेम्पलेट्स।',
    priceInr: 499,
    compareAtPriceInr: 899,
    isFree: false,
    isBundle: false,
    isFeatured: true,
    isNewArrival: true,
    collectionKey: 'founder-launch',
    coverTheme: 'navy',
    imageUrl: IMG_AI,
    fileFormat: 'JSON / Markdown',
    fileSizeLabel: '4.6 MB',
    compatibility: 'Gemini, ChatGPT, Claude, Notion AI, and API workflows',
    licenseType: 'Team Internal License',
    licenseSummary: 'Usable across one organization up to 25 seats. Redistribution prohibited.',
    features: [
      '240 tested prompts grouped across 8 business disciplines',
      'Copy-ready variable placeholders for fast adaptation',
      'Built-in negative constraints to reduce vague outputs',
      'Structured JSON & Markdown export included',
    ],
    whatsIncluded: [
      'Prompt Library JSON Export',
      'Quick-Reference Markdown Index',
      'Prompt Quality Evaluation Worksheet',
    ],
    downloadLimit: 12,
    assetFileName: 'abhiman-executive-ai-prompt-library.json',
    assetMimeType: 'application/json; charset=utf-8',
    assetContent: JSON.stringify(
      {
        title: 'Executive AI Prompt Library',
        publisher: 'ABHIMAN AI GROUP',
        version: '1.0',
        samplePrompts: [
          {
            category: 'Product Strategy',
            title: 'PRD Edge-Case Auditor',
            prompt: 'Review the following specification for {{product_name}}. Identify security risks, missing error states, billing edge cases, and accessibility gaps. Output a prioritized table with severity and owner.',
          },
          {
            category: 'Growth & Copy',
            title: 'Landing Page Clarity Pass',
            prompt: 'Rewrite this hero headline and value proposition for {{audience}} in {{language}}. Keep headlines under 10 words, avoid hype adjectives, and include one concrete verifiable outcome.',
          },
          {
            category: 'Engineering',
            title: 'API Contract Reviewer',
            prompt: 'Inspect this REST endpoint contract for input validation gaps, auth bypass risks, pagination issues, and backwards-compatibility concerns.',
          },
        ],
      },
      null,
      2,
    ),
  },
  {
    id: 'prod-excel-gst-finance',
    slug: 'india-startup-finance-gst-workbook',
    categoryId: 'cat-excel',
    title: 'Startup Finance & GST Workbook',
    titleHi: 'स्टार्टअप फाइनेंस और जीएसटी वर्कबुक',
    subtitle: 'Cash-flow forecasting, unit economics, invoice ledger, and GST summary CSV/Excel suite.',
    description:
      'Engineered specifically for Indian digital businesses and SaaS teams selling in INR and USD. Track revenue cohorts, CAC/LTV, monthly GST output/input credits, burn rate, and 24-month runway projections cleanly.',
    descriptionHi:
      'भारतीय डिजिटल व्यवसायों और स्टार्टअप्स के लिए कैश-फ्लो, यूनिट इकोनॉमिक्स और जीएसटी सारांश वर्कबुक।',
    priceInr: 899,
    compareAtPriceInr: 1499,
    isFree: false,
    isBundle: false,
    isFeatured: true,
    isNewArrival: false,
    collectionKey: 'founder-launch',
    coverTheme: 'slate',
    imageUrl: IMG_BUSINESS,
    fileFormat: 'CSV / XLSX Spec',
    fileSizeLabel: '6.2 MB',
    compatibility: 'Microsoft Excel 2019+, Google Sheets, Apple Numbers',
    licenseType: 'Single Commercial License',
    licenseSummary: 'Authorized for one business entity or client engagement.',
    features: [
      '24-month automated profit & loss projection model',
      'INR & multi-currency GST invoice tracking ledger',
      'Digital product unit economics & discount impact matrix',
      'Zero external macros required — pure standard formulas',
    ],
    whatsIncluded: [
      'Financial Ledger Starter CSV',
      'Formula Documentation & Assumptions Guide',
      'Monthly Close Checklist',
    ],
    downloadLimit: 10,
    assetFileName: 'abhiman-startup-finance-gst-ledger.csv',
    assetMimeType: 'text/csv; charset=utf-8',
    assetContent: `Month,Product_Category,Gross_Revenue_INR,Discount_INR,Taxable_Value_INR,GST_18_INR,Total_Collected_INR,Payment_Fees_INR,Net_Proceeds_INR\n2026-01,Digital Templates,0,0,0,0,0,0,0\n2026-02,E-books & Guides,0,0,0,0,0,0,0\n`,
  },
  {
    id: 'prod-website-saas-kit',
    slug: 'abhiman-modern-saas-landing-kit',
    categoryId: 'cat-website',
    title: 'Modern SaaS Website Starter Kit',
    titleHi: 'मॉडर्न सास वेबसाइट स्टार्टर किट',
    subtitle: 'Responsive React + Tailwind v4 marketing sections with crisp dark/light navy tokens.',
    description:
      'Skip repetitive wireframe setup. This production-ready starter kit gives you responsive navigation, split hero layouts, pricing comparisons, FAQ accordions, SEO meta templates, and accessible form components crafted with strict spacing math.',
    descriptionHi:
      'आधुनिक रिएक्ट और टेलविंड सीएसएस पर आधारित तेज़, सुलभ और प्रीमियम लैंडिंग पेज स्टार्टर किट।',
    priceInr: 1299,
    compareAtPriceInr: 1999,
    isFree: false,
    isBundle: false,
    isFeatured: true,
    isNewArrival: true,
    collectionKey: 'founder-launch',
    coverTheme: 'navy',
    imageUrl: IMG_WEB,
    fileFormat: 'HTML / CSS / TSX',
    fileSizeLabel: '9.8 MB',
    compatibility: 'React 18/19, Vite, Next.js, Tailwind CSS v4',
    licenseType: 'Extended Commercial License',
    licenseSummary: 'Build unlimited client or commercial sites. Cannot resell as a competing template kit.',
    features: [
      'Accessible keyboard-navigable navigation & dialog primitives',
      'Clean SEO, OpenGraph, and structured metadata boilerplate',
      'Tabular-numeral pricing & comparison tables',
      'Mobile-first layouts verified at 375px, 768px, and 1440px',
    ],
    whatsIncluded: [
      'HTML/Tailwind Starter Blueprint',
      'Design Tokens CSS Reference',
      'Responsive Section Checklist',
    ],
    downloadLimit: 15,
    assetFileName: 'abhiman-saas-landing-blueprint.html',
    assetMimeType: 'text/plain; charset=utf-8',
    assetContent: `<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>Modern SaaS Starter — ABHIMAN DIGITAL STORE</title>\n</head>\n<body style="font-family: system-ui, sans-serif; color: #071426; margin: 0;">\n  <main style="max-width: 1120px; margin: 0 auto; padding: 64px 24px;">\n    <h1>Launch faster with clean, accessible web architecture.</h1>\n    <p>Starter blueprint generated by ABHIMAN DIGITAL STORE.</p>\n  </main>\n</body>\n</html>\n`,
  },
  {
    id: 'prod-notion-founder-os',
    slug: 'notion-operating-system-for-founders',
    categoryId: 'cat-notion',
    title: 'Notion Founder Operating System',
    titleHi: 'नोशन फाउंडर ऑपरेटिंग सिस्टम',
    subtitle: 'Unified workspace for OKRs, sprint planning, customer CRM, SOP wiki, and launch checklists.',
    description:
      'Keep every product spec, customer interview, quarterly goal, and content calendar linked in one fast, distraction-free Notion system built for solo founders and lean remote teams.',
    descriptionHi:
      'सोलो संस्थापकों और टीमों के लिए ओकेआर, सीआरएम, स्प्रिंट प्लानिंग और एसओपी विकी हेतु एकीकृत नोशन सिस्टम।',
    priceInr: 699,
    compareAtPriceInr: 1099,
    isFree: false,
    isBundle: false,
    isFeatured: true,
    isNewArrival: false,
    collectionKey: 'creator-studio',
    coverTheme: 'navy',
    imageUrl: IMG_AI,
    fileFormat: 'Markdown / Notion Import',
    fileSizeLabel: '3.4 MB',
    compatibility: 'Notion Free & Plus plans (Web, Desktop, Mobile)',
    licenseType: 'Single Team License',
    licenseSummary: 'Unlimited workspace members within one company. Do not resell template link.',
    features: [
      'Relational databases linking Goals → Projects → Tasks',
      'Built-in customer discovery & CRM pipeline views',
      'Weekly executive review & retrospective template',
      'Bilingual quick-setup onboarding guide',
    ],
    whatsIncluded: [
      'Importable Notion Structure Blueprint',
      'Database Property Schema Documentation',
      'Weekly Operating Rhythm Guide',
    ],
    downloadLimit: 10,
    assetFileName: 'abhiman-notion-founder-os-blueprint.md',
    assetMimeType: 'text/markdown; charset=utf-8',
    assetContent: `# Notion Founder Operating System\n\nImport this blueprint into Notion to initialize:\n- Strategic Goals (OKRs)\n- Product Roadmap & Spec Tracker\n- Customer CRM & Verified Feedback Log\n- Operations Wiki & Launch Checklists\n`,
  },
  {
    id: 'prod-free-launch-checklist',
    slug: 'free-digital-product-launch-checklist',
    categoryId: 'cat-business',
    title: 'Digital Product Launch Checklist',
    titleHi: 'डिजिटल प्रोडक्ट लॉन्च चेकलिस्ट',
    subtitle: 'Complimentary 42-point checklist covering pricing, legal pages, GST readiness, and QA.',
    description:
      'Download our complimentary launch blueprint used before shipping new products at ABHIMAN AI GROUP. Covers storefront architecture, security controls, payment webhook validation, SEO tags, and customer support flows.',
    descriptionHi:
      'मूल्य निर्धारण, कानूनी पेज़, सुरक्षा और भुगतान सत्यापन हेतु हमारी निःशुल्क 42-बिंदु लॉन्च चेकलिस्ट।',
    priceInr: 0,
    compareAtPriceInr: null,
    isFree: true,
    isBundle: false,
    isFeatured: false,
    isNewArrival: true,
    collectionKey: 'free-resources',
    coverTheme: 'ice',
    imageUrl: null,
    fileFormat: 'Markdown Guide',
    fileSizeLabel: '420 KB',
    compatibility: 'Any text editor, Notion, Obsidian, or browser',
    licenseType: 'Free Standard License',
    licenseSummary: 'Free for personal and commercial use. Credit appreciated when referencing.',
    features: [
      '42 actionable pre-launch & post-launch verification items',
      'Dedicated India commerce & GST readiness section',
      'Security checklist for digital delivery & auth',
      'Instant complimentary download with account sign-in',
    ],
    whatsIncluded: [
      'Complete 42-Point Launch Checklist',
      'Post-Launch QA Sign-Off Sheet',
    ],
    downloadLimit: 25,
    assetFileName: 'abhiman-free-launch-checklist.md',
    assetMimeType: 'text/markdown; charset=utf-8',
    assetContent: `# 42-Point Digital Product Launch Checklist — FREE EDITION\n\n## 1. Storefront & Catalog\n- [ ] Unique product titles, clear INR pricing, and concise subtitles\n- [ ] Accurate file format, size, and compatibility details\n- [ ] Working category filters, price filters, and sorting\n\n## 2. Payments & Security\n- [ ] Server-side order calculation (never trust frontend prices)\n- [ ] Signed HMAC webhook verification before granting download access\n- [ ] Temporary expiring download links with download limits\n- [ ] Legal pages published (Privacy, Terms, Refund, License Policy)\n`,
  },
  {
    id: 'prod-pitch-deck-series',
    slug: 'investor-pitch-deck-system',
    categoryId: 'cat-presentations',
    title: 'Executive Pitch Deck System',
    titleHi: 'एग्जीक्यूटिव पिच डेक सिस्टम',
    subtitle: '48 structured slides for seed fundraising, enterprise proposals, and quarterly reviews.',
    description:
      'Built for clarity in the boardroom. Features clean problem-solution narratives, unit-economics layouts, competitive positioning grids, and roadmap timelines free of distracting visual clutter.',
    descriptionHi:
      'सीड फंडिंग, एंटरप्राइज प्रस्तावों और त्रैमासिक समीक्षाओं के लिए 48 स्पष्ट और प्रभावशाली स्लाइड।',
    priceInr: 749,
    compareAtPriceInr: 1199,
    isFree: false,
    isBundle: false,
    isFeatured: false,
    isNewArrival: true,
    collectionKey: 'founder-launch',
    coverTheme: 'navy',
    imageUrl: null,
    fileFormat: 'JSON / Slide Outline',
    fileSizeLabel: '14.2 MB',
    compatibility: 'PowerPoint, Google Slides, Keynote, Pitch',
    licenseType: 'Single Commercial License',
    licenseSummary: 'Unlimited internal and investor presentations for one organization.',
    features: [
      '48 master slide layouts in 16:9 widescreen',
      'Dedicated financial table & KPI narrative structures',
      'Dark navy & crisp white theme variants',
      'Presenter notes outlining recommended talking points',
    ],
    whatsIncluded: [
      'Slide Narrative Blueprint & Script Guide',
      'Deck Structure Outline (Seed & Series A)',
      'Typography Scale Specification',
    ],
    downloadLimit: 10,
    assetFileName: 'abhiman-investor-pitch-deck-outline.md',
    assetMimeType: 'text/markdown; charset=utf-8',
    assetContent: `# Executive Investor Pitch Deck System\n\n## Recommended 12-Slide Flow\n1. Cover & One-Line Positioning\n2. Problem & Cost of Inaction\n3. Solution & Product Demonstration\n4. Why Now (Market Inflection)\n5. Market Size (Bottom-Up Calculation)\n6. Business Model & Unit Economics\n7. Verified Traction & Milestones\n8. Go-To-Market Distribution\n9. Competitive Architecture\n10. Team & Domain Depth\n11. Financial Plan (24 Months)\n12. Capital Allocation & Milestones\n`,
  },
  {
    id: 'prod-social-launch-kit',
    slug: 'product-launch-social-media-kit',
    categoryId: 'cat-social',
    title: 'Product Launch Social Media Kit',
    titleHi: 'प्रोडक्ट लॉन्च सोशल मीडिया किट',
    subtitle: '30-day multi-channel launch calendar, caption frameworks, and structured carousel briefs.',
    description:
      'Coordinate cohesive launches across LinkedIn, Instagram, YouTube, and X without generic filler posts. Includes hook structures, educational thread templates, and visual pacing specs.',
    descriptionHi:
      'लिंक्डइन, इंस्टाग्राम, यूट्यूब और एक्स के लिए 30-दिवसीय लॉन्च कैलेंडर और कंटेंट फ्रेमवर्क।',
    priceInr: 449,
    compareAtPriceInr: 799,
    isFree: false,
    isBundle: false,
    isFeatured: false,
    isNewArrival: false,
    collectionKey: 'creator-studio',
    coverTheme: 'electric',
    imageUrl: IMG_DESIGN,
    fileFormat: 'CSV / Content Guide',
    fileSizeLabel: '5.1 MB',
    compatibility: 'Notion, Google Sheets, Excel, Canva',
    licenseType: 'Commercial Creator License',
    licenseSummary: 'For personal brand or up to 3 managed client accounts.',
    features: [
      '30-day sequenced launch calendar CSV',
      '45 educational & product-story post frameworks',
      'Platform-specific formatting & aspect ratio sheet',
      'Post-launch engagement tracking columns',
    ],
    whatsIncluded: [
      '30-Day Launch Calendar CSV',
      'Carousel Copy Structure Reference',
    ],
    downloadLimit: 10,
    assetFileName: 'abhiman-30-day-social-launch-calendar.csv',
    assetMimeType: 'text/csv; charset=utf-8',
    assetContent: `Day,Channel,Format,Theme,Primary_Goal\n1,LinkedIn,Carousel,Problem Breakdown,Awareness\n3,Instagram,Reel Script,Behind the Build,Engagement\n7,X,Thread,Architecture Notes,Authority\n14,LinkedIn,Case Outline,Launch Day Announcement,Conversion\n`,
  },
  {
    id: 'prod-business-sop-pack',
    slug: 'agency-client-operations-sop-pack',
    categoryId: 'cat-business',
    title: 'Client Operations & SOP Pack',
    titleHi: 'क्लाइंट ऑपरेशंस और एसओपी पैक',
    subtitle: 'Proposals, onboarding questionnaires, SLA checklists, and project handover templates.',
    description:
      'Standardize how your consultancy or digital agency scopes projects, aligns expectations, tracks revisions, and delivers final files with professional clarity.',
    descriptionHi:
      'कंसल्टेंसी और डिजिटल एजेंसियों के लिए प्रस्ताव, ऑनबोर्डिंग, एसएलए और प्रोजेक्ट हैंडओवर टेम्पलेट्स।',
    priceInr: 599,
    compareAtPriceInr: 999,
    isFree: false,
    isBundle: false,
    isFeatured: false,
    isNewArrival: false,
    collectionKey: 'founder-launch',
    coverTheme: 'slate',
    imageUrl: IMG_BUSINESS,
    fileFormat: 'Markdown / Doc Kit',
    fileSizeLabel: '3.8 MB',
    compatibility: 'Google Docs, Microsoft Word, Notion, PDF',
    licenseType: 'Single Agency License',
    licenseSummary: 'Unlimited internal client engagements for one agency.',
    features: [
      'Structured project proposal & milestone schedule template',
      'Client intake & brand asset checklist',
      'Scope-change approval request log',
      'Final digital asset handover certificate',
    ],
    whatsIncluded: [
      'SOP Operations Manual Blueprint',
      'Client Onboarding Packet',
      'Handover & Sign-Off Sheet',
    ],
    downloadLimit: 10,
    assetFileName: 'abhiman-client-operations-sop-pack.md',
    assetMimeType: 'text/markdown; charset=utf-8',
    assetContent: `# Client Operations & SOP Pack\n\n## Standard Delivery Lifecycle\n1. Discovery & Written Scope Sign-Off\n2. Kickoff Onboarding Questionnaire\n3. Milestone Reviews & Change Requests\n4. Final QA & Credential Handover\n`,
  },
  {
    id: 'prod-edu-prompt-workbook',
    slug: 'foundations-of-ai-literacy-workbook',
    categoryId: 'cat-education',
    title: 'AI Literacy Study Workbook',
    titleHi: 'एआई साक्षरता अध्ययन कार्यपुस्तिका',
    subtitle: 'Free bilingual classroom and self-study resource explaining core modern AI concepts.',
    description:
      'Designed for students, educators, and non-technical professionals in India. Covers how language models work, safe usage practices, citation habits, and practical guided exercises.',
    descriptionHi:
      'विद्यार्थियों और शिक्षकों के लिए निःशुल्क द्विभाषी अध्ययन पुस्तिका जिसमें एआई के सुरक्षित और व्यावहारिक उपयोग सिखाए गए हैं।',
    priceInr: 0,
    compareAtPriceInr: null,
    isFree: true,
    isBundle: false,
    isFeatured: false,
    isNewArrival: true,
    collectionKey: 'free-resources',
    coverTheme: 'ice',
    imageUrl: null,
    fileFormat: 'Markdown Workbook',
    fileSizeLabel: '860 KB',
    compatibility: 'All devices, printable to PDF/A4',
    licenseType: 'Educational Open License',
    licenseSummary: 'Free for classroom teaching, personal study, and non-commercial distribution.',
    features: [
      'Clear English & Hindi glossary of key concepts',
      '8 hands-on guided reflection exercises',
      'Academic integrity & verification habits guide',
      'Free instant download for registered learners',
    ],
    whatsIncluded: [
      'Bilingual AI Literacy Study Workbook',
      'Exercise Answer Framework',
    ],
    downloadLimit: 30,
    assetFileName: 'abhiman-ai-literacy-study-workbook.md',
    assetMimeType: 'text/markdown; charset=utf-8',
    assetContent: `# AI Literacy Study Workbook (Free Edition)\n\nPublisher: ABHIMAN AI GROUP\n\n## Module 1: Understanding How Modern AI Assists Work\nModern models predict helpful patterns based on training knowledge and context. Always verify facts, calculations, and citations from primary sources.\n\n## Bilingual Glossary\n- Prompt (प्रॉम्प्ट): The instruction and context you provide.\n- Verification (सत्यापन): Checking outputs against trustworthy primary records.\n`,
  },
  {
    id: 'prod-founder-complete-bundle',
    slug: 'founder-complete-digital-bundle',
    categoryId: 'cat-business',
    title: 'Complete Founder Launch Bundle',
    titleHi: 'कम्प्लीट फाउंडर लॉन्च बंडल',
    subtitle: '4 flagship assets together: AI Playbook, Finance Workbook, Pitch Deck, and Prompt Library.',
    description:
      'Everything an emerging digital business needs to plan, price, pitch, and ship under one unified license—saving ₹1,146 compared to purchasing each resource individually.',
    descriptionHi:
      'एक ही बंडल में 4 प्रमुख डिजिटल संसाधन: एआई प्लेबुक, फाइनेंस वर्कबुक, पिच डेक और प्रॉम्प्ट लाइब्रेरी।',
    priceInr: 1799,
    compareAtPriceInr: 2946,
    isFree: false,
    isBundle: true,
    isFeatured: true,
    isNewArrival: true,
    collectionKey: 'founder-launch',
    coverTheme: 'navy',
    imageUrl: IMG_WEB,
    fileFormat: 'Multi-Asset Kit',
    fileSizeLabel: '43.4 MB',
    compatibility: 'PDF, Excel/Sheets, Notion, Slides, JSON/Markdown',
    licenseType: 'Extended Founder License',
    licenseSummary: 'Single entity commercial rights across all four bundled digital products.',
    features: [
      'Includes Applied AI Product Playbook (₹799 value)',
      'Includes Startup Finance & GST Workbook (₹899 value)',
      'Includes Executive Pitch Deck System (₹749 value)',
      'Includes Executive AI Prompt Library (₹499 value)',
    ],
    whatsIncluded: [
      'All 4 Complete Resource Kits',
      'Unified Commercial License Certificate',
      'Priority updates for future editions',
    ],
    downloadLimit: 20,
    assetFileName: 'abhiman-complete-founder-bundle-index.json',
    assetMimeType: 'application/json; charset=utf-8',
    assetContent: JSON.stringify(
      {
        bundle: 'Complete Founder Launch Bundle',
        publisher: 'ABHIMAN AI GROUP',
        includedAssets: [
          'Applied AI Product Playbook',
          'Startup Finance & GST Workbook',
          'Executive Pitch Deck System',
          'Executive AI Prompt Library',
        ],
        license: 'Extended Founder License',
      },
      null,
      2,
    ),
  },
];

export function buildInitialProducts(privateFilesDir: string): StoredProduct[] {
  fs.mkdirSync(privateFilesDir, { recursive: true });
  const now = new Date().toISOString();

  return BLUEPRINTS.map((bp, index) => {
    const storageKey = `${bp.id}-${bp.assetFileName}`;
    const fullPath = path.join(privateFilesDir, storageKey);
    const buffer = Buffer.from(bp.assetContent, 'utf8');
    if (!fs.existsSync(fullPath)) {
      fs.writeFileSync(fullPath, buffer);
    }
    const checksumSha256 = crypto.createHash('sha256').update(buffer).digest('hex');

    const previews = bp.imageUrl
      ? [
          {
            id: `prev-${bp.id}-1`,
            url: bp.imageUrl,
            alt: `${bp.title} preview`,
            isPrimary: true,
          },
        ]
      : [];

    return {
      id: bp.id,
      slug: bp.slug,
      categoryId: bp.categoryId,
      title: bp.title,
      titleHi: bp.titleHi,
      subtitle: bp.subtitle,
      description: bp.description,
      descriptionHi: bp.descriptionHi,
      priceInr: bp.priceInr,
      compareAtPriceInr: bp.compareAtPriceInr ?? null,
      isFree: bp.isFree,
      isBundle: bp.isBundle,
      isFeatured: bp.isFeatured,
      isNewArrival: bp.isNewArrival,
      isPublished: true,
      collectionKey: bp.collectionKey ?? null,
      coverTheme: bp.coverTheme,
      fileFormat: bp.fileFormat,
      fileSizeLabel: bp.fileSizeLabel,
      compatibility: bp.compatibility,
      licenseType: bp.licenseType,
      licenseSummary: bp.licenseSummary,
      features: bp.features,
      whatsIncluded: bp.whatsIncluded,
      downloadLimit: bp.downloadLimit,
      salesCount: 0, // Strictly real sales data only!
      previews,
      files: [
        {
          id: `file-${bp.id}-1`,
          fileName: bp.assetFileName,
          storageKey,
          mimeType: bp.assetMimeType,
          byteSize: buffer.byteLength,
          version: '1.0',
          checksumSha256,
        },
      ],
      createdAt: new Date(Date.now() - (BLUEPRINTS.length - index) * 86400000).toISOString(),
      updatedAt: now,
    };
  });
}
