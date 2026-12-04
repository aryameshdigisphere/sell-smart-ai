export interface WalkthroughSlide {
  id: string;
  imagePath: string;
  label: string;
  captionHint: string;
  weight: number;
}

export interface WalkthroughChapter {
  id: string;
  indexLabel: string;
  mp3Filename: string;
  title: string;
  pageTag: string;
  script: string;
  estimatedSpeechSec: number;
  slides: WalkthroughSlide[];
  isClosingCard?: boolean;
}

export interface ComputedSlideTiming {
  slideId: string;
  chapterId: string;
  chapterTitle: string;
  mp3Filename: string;
  imagePath: string;
  label: string;
  script: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  isClosingCard?: boolean;
}

export interface ComputedChapterTiming {
  chapterId: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  audioStartSec: number;
  audioDurationSec: number;
}

export const DEFAULT_VOICEOVER_STYLE =
  'Clear, warm, confident B2B SaaS product narrator with natural pacing and crisp articulation';

export const VOICE_PERSONAS = [
  { id: 'Kore', label: 'Kore · Crisp Executive' },
  { id: 'Charon', label: 'Charon · Deep Authority' },
  { id: 'Puck', label: 'Puck · Energetic Guide' },
  { id: 'Fenrir', label: 'Fenrir · Warm Baritone' },
  { id: 'Zephyr', label: 'Zephyr · Bright Studio' },
] as const;

export type VoicePersonaId = (typeof VOICE_PERSONAS)[number]['id'];

export const INITIAL_WALKTHROUGH_CHAPTERS: WalkthroughChapter[] = [
  {
    id: '00-landing',
    indexLabel: '00',
    mp3Filename: '00-landing.mp3',
    title: 'Landing Page',
    pageTag: 'Welcome & Trial',
    script:
      'Welcome to SellSmart Ai,Aryameshdigisphere invites you for 15 days trial and then you can continue by paying the very competitive price',
    estimatedSpeechSec: 9.0,
    slides: [
      {
        id: 'landing-page',
        imagePath: '/assets/aistudio/Landing_Page_4105067c.png',
        label: 'Landing & Sign-In Portal',
        captionHint:
          'Welcome to SellSmart Ai,Aryameshdigisphere invites you for 15 days trial and then you can continue by paying the very competitive price',
        weight: 1.5,
      },
    ],
  },
  {
    id: '01-overview',
    indexLabel: '01',
    mp3Filename: '01-overview.mp3',
    title: 'Overview',
    pageTag: 'Operations Dashboard',
    script:
      'Welcome to SELL SMART AI. The Overview shows your sales, net profit, margins, and low-stock alerts in one place.',
    estimatedSpeechSec: 8.5,
    slides: [
      {
        id: 'overview-kpi',
        imagePath: '/assets/aistudio/01-Overview.png_8d44052b.png',
        label: 'Overview KPIs & Restock Notice',
        captionHint: 'Sales, net profit, margins, and low-stock alerts',
        weight: 1.25,
      },
      {
        id: 'overview-trends',
        imagePath: '/assets/aistudio/01B-Overview.png_45cad7f0.png',
        label: 'Daily Revenue Trends & Stock Radar',
        captionHint: 'Revenue velocity and immediate re-order alerts',
        weight: 1.0,
      },
      {
        id: 'overview-orders',
        imagePath: '/assets/aistudio/01C-Overview.png_95efbb23.png',
        label: 'Recent Orders Stream & AI Studio Card',
        captionHint: 'Live order syncing and quick studio launch',
        weight: 0.9,
      },
    ],
  },
  {
    id: '02-profit-calculator',
    indexLabel: '02',
    mp3Filename: '02-profit-calculator.mp3',
    title: 'Profit Calculator',
    pageTag: 'Unit Economics',
    script:
      'The Profit Calculator breaks down your costs item by item, and shows your margins and break-even price.',
    estimatedSpeechSec: 7.5,
    slides: [
      {
        id: 'profit-unit',
        imagePath: '/assets/aistudio/02A-profitcalculator.PNG_f089750d.png',
        label: 'Unit Pricing, COGS & Break-Even Price',
        captionHint: 'Projected net profit, ROI, and safe pricing threshold',
        weight: 1.05,
      },
      {
        id: 'profit-statement',
        imagePath: '/assets/aistudio/02B-profitcaculator.png_77f33dfe.png',
        label: 'Full Financial Statement & Cost Breakdown',
        captionHint: 'Packaging, shipping, gateway fees, and cost distribution',
        weight: 1.05,
      },
    ],
  },
  {
    id: '03-orders-inventory',
    indexLabel: '03',
    mp3Filename: '03-orders-inventory.mp3',
    title: 'Orders & Inventory',
    pageTag: 'Fulfillment Hub',
    script:
      'Orders and Inventory keeps your stock under control, and helps prevent selling items you do not have.',
    estimatedSpeechSec: 7.2,
    slides: [
      {
        id: 'inventory-table',
        imagePath: '/assets/aistudio/03A-OrderManagerment_168c71b3.png',
        label: 'Catalog & Live Order Management',
        captionHint: 'SKU stock levels, safety alerts, and quick adjustments',
        weight: 1.1,
      },
      {
        id: 'inventory-add',
        imagePath: '/assets/aistudio/03B-OrderManagerment_992fce1b.png',
        label: 'Add Inventory Product & Stock Guard',
        captionHint: 'Strict zero-or-higher stock validation and thresholds',
        weight: 0.95,
      },
    ],
  },
  {
    id: '04-content-studio',
    indexLabel: '04',
    mp3Filename: '04-content-studio.mp3',
    title: 'Content Studio',
    pageTag: 'SEO & Social',
    script:
      'The Content Studio creates SEO listings, social captions, and keywords in seconds.',
    estimatedSpeechSec: 6.5,
    slides: [
      {
        id: 'seo-listings',
        imagePath: '/assets/aistudio/04A-SEO.png_de44a8cd.png',
        label: 'SEO Product Listing & Meta Tags',
        captionHint: 'Titles, collection snippets, and detailed product descriptions',
        weight: 1.0,
      },
      {
        id: 'seo-social',
        imagePath: '/assets/aistudio/04B-SEO.png_9fe76520.png',
        label: 'Social Media Content Generator',
        captionHint: 'Instagram, Facebook, Pinterest, and YouTube hooks',
        weight: 1.0,
      },
      {
        id: 'seo-targeting',
        imagePath: '/assets/aistudio/04C-SEO.png_8593552b.png',
        label: 'Brief Targeting, Intent & Brand Tone',
        captionHint: 'Regional targeting and search intent controls',
        weight: 0.95,
      },
    ],
  },
  {
    id: '05-settings',
    indexLabel: '05',
    mp3Filename: '05-settings.mp3',
    title: 'Settings',
    pageTag: 'Localization & Backup',
    script:
      'In Settings, choose your currency, brand name, and data backup options.',
    estimatedSpeechSec: 5.5,
    slides: [
      {
        id: 'settings-main',
        imagePath: '/assets/aistudio/05A-Setting.png_ea29249d.png',
        label: 'Currency, Brand Tone & Data Backup',
        captionHint: 'USD, GBP, CAD, AUD, INR localization and local backups',
        weight: 1.15,
      },
    ],
  },
  {
    id: '06-about',
    indexLabel: '06',
    mp3Filename: '06-about.mp3',
    title: 'About Us',
    pageTag: 'Company',
    script: 'About Us explains who we are and what SELL SMART AI does.',
    estimatedSpeechSec: 4.8,
    slides: [
      {
        id: 'about-main',
        imagePath: '/assets/aistudio/06A-About.png_3449707c.png',
        label: 'About SELL SMART AI & AryameshDigiSphere',
        captionHint: 'Who we are, what we offer, and our practical approach',
        weight: 1.0,
      },
    ],
  },
  {
    id: '07-contact',
    indexLabel: '07',
    mp3Filename: '07-contact.mp3',
    title: 'Contact Us',
    pageTag: 'Support',
    script:
      'For product, account, or billing questions, contact our support team from this page.',
    estimatedSpeechSec: 6.2,
    slides: [
      {
        id: 'contact-main',
        imagePath: '/assets/aistudio/07A-Contact.png_ea97b32e.png',
        label: 'Customer Support & Billing Assistance',
        captionHint: 'Dedicated support channel and response guidance',
        weight: 1.0,
      },
    ],
  },
  {
    id: '08-pricing',
    indexLabel: '08',
    mp3Filename: '08-pricing.mp3',
    title: 'Pricing',
    pageTag: 'Plans & Renewal',
    script:
      'Here you can see the initial and annual renewal prices, in your chosen currency.',
    estimatedSpeechSec: 6.0,
    slides: [
      {
        id: 'pricing-main',
        imagePath: '/assets/aistudio/08A-Pricing.png_3e727c57.png',
        label: 'Annual Access & Manual Renewal Pricing',
        captionHint: 'Transparent 12-month initial and renewal pricing in 5 currencies',
        weight: 1.15,
      },
    ],
  },
  {
    id: '09-privacy',
    indexLabel: '09',
    mp3Filename: '09-privacy.mp3',
    title: 'Privacy Policy',
    pageTag: 'Data Handling',
    script: 'This page explains how your information is handled.',
    estimatedSpeechSec: 4.5,
    slides: [
      {
        id: 'privacy-1',
        imagePath: '/assets/aistudio/10A-Privacy.png_eda1060c.png',
        label: 'Privacy: Information & AI Processing',
        captionHint: 'Workspace storage, payments, and Gemini integration',
        weight: 0.9,
      },
      {
        id: 'privacy-2',
        imagePath: '/assets/aistudio/10B-Privacy.png_9925d935.png',
        label: 'Privacy: Purposes, Retention & Security',
        captionHint: 'Security safeguards and data retention',
        weight: 0.85,
      },
      {
        id: 'privacy-3',
        imagePath: '/assets/aistudio/10C-Privacy.png_07359ea6.png',
        label: 'Privacy: User Choices & Rights',
        captionHint: 'Access, correction, and privacy contact',
        weight: 0.85,
      },
    ],
  },
  {
    id: '10-refund',
    indexLabel: '10',
    mp3Filename: '10-refund.mp3',
    title: 'Refund Policy',
    pageTag: 'Billing Terms',
    script: 'This page sets out the refund terms.',
    estimatedSpeechSec: 4.0,
    slides: [
      {
        id: 'refund-1',
        imagePath: '/assets/aistudio/11A-REFUND.png_ab1ed58b.png',
        label: 'Refund & Cancellation Overview',
        captionHint: 'Manual renewal and duplicate-charge refund review',
        weight: 0.9,
      },
      {
        id: 'refund-2',
        imagePath: '/assets/aistudio/11B-REFUND.png_7f97fcc5.png',
        label: 'Refund Support & Renewal Cancellation',
        captionHint: 'How to request billing help',
        weight: 0.85,
      },
    ],
  },
  {
    id: '11-delivery',
    indexLabel: '11',
    mp3Filename: '11-delivery.mp3',
    title: 'Delivery Policy',
    pageTag: 'Digital Access',
    script: 'This page describes delivery and dispatch terms.',
    estimatedSpeechSec: 4.2,
    slides: [
      {
        id: 'delivery-main',
        imagePath: '/assets/aistudio/12A-Delivery.png_519c2821.png',
        label: 'Shipping & Digital Delivery Policy',
        captionHint: 'Electronic software delivery and access enablement',
        weight: 1.0,
      },
    ],
  },
  {
    id: '12-terms',
    indexLabel: '12',
    mp3Filename: '12-terms.mp3',
    title: 'Terms & Conditions',
    pageTag: 'Software Terms',
    script: 'This page sets out the terms for using the software.',
    estimatedSpeechSec: 4.5,
    slides: [
      {
        id: 'terms-1',
        imagePath: '/assets/aistudio/09A-T_C.png_ee8a43f2.png',
        label: 'Terms: Acceptance & Access Period',
        captionHint: 'Eligibility and 12-month subscription terms',
        weight: 0.9,
      },
      {
        id: 'terms-2',
        imagePath: '/assets/aistudio/09B-T_C.png_235a4eef.png',
        label: 'Terms: Payments, Data & Liability',
        captionHint: 'Payment processing, data accuracy, and IP',
        weight: 0.85,
      },
      {
        id: 'terms-3',
        imagePath: '/assets/aistudio/09C-T_C.png_f800c32a.png',
        label: 'Terms: Governing Law & Contact',
        captionHint: 'Suspension, governing law, and support contact',
        weight: 0.85,
      },
    ],
  },
];

export function computeTimelineSchedule(
  chapters: WalkthroughChapter[],
  targetTotalSec: number,
  measuredAudioDurations: Record<string, number> = {}
): {
  totalDurationSec: number;
  chapterTimings: ComputedChapterTiming[];
  slideTimings: ComputedSlideTiming[];
} {
  const clampedTarget = Math.min(180, Math.max(120, targetTotalSec));

  // Baseline duration needed per chapter so speech fits comfortably + visual dwell
  const rawChapterNeeds = chapters.map((ch) => {
    const audioDur = measuredAudioDurations[ch.id] ?? ch.estimatedSpeechSec;
    const minNeededForSpeech = audioDur + 1.4; // 0.5s pre-roll + 0.9s post-hold
    const slideWeightSum = ch.slides.reduce((acc, s) => acc + s.weight, 0);
    const minNeededForSlides = ch.slides.length * 3.6;
    const baseNeed = Math.max(minNeededForSpeech, minNeededForSlides);
    return { ch, audioDur, baseNeed, slideWeightSum };
  });

  const sumBase = rawChapterNeeds.reduce((acc, item) => acc + item.baseNeed, 0);
  const extraBudget = Math.max(0, clampedTarget - sumBase);
  const totalSlideWeights = rawChapterNeeds.reduce((acc, item) => acc + item.slideWeightSum, 0);

  let cursor = 0;
  const chapterTimings: ComputedChapterTiming[] = [];
  const slideTimings: ComputedSlideTiming[] = [];

  for (const item of rawChapterNeeds) {
    const { ch, audioDur, baseNeed, slideWeightSum } = item;
    const extraShare =
      totalSlideWeights > 0 ? (extraBudget * slideWeightSum) / totalSlideWeights : 0;
    const chapterDuration = Number((baseNeed + extraShare).toFixed(2));
    const chapterStart = Number(cursor.toFixed(2));
    const chapterEnd = Number((chapterStart + chapterDuration).toFixed(2));

    // Start speech 0.45s into the chapter so visual transition settles before voice enters
    const audioStart = Number((chapterStart + 0.45).toFixed(2));

    chapterTimings.push({
      chapterId: ch.id,
      startSec: chapterStart,
      endSec: chapterEnd,
      durationSec: chapterDuration,
      audioStartSec: audioStart,
      audioDurationSec: Number(audioDur.toFixed(2)),
    });

    let slideCursor = chapterStart;
    ch.slides.forEach((slide, idx) => {
      const isLast = idx === ch.slides.length - 1;
      const slideDur = isLast
        ? Number((chapterEnd - slideCursor).toFixed(2))
        : Number(((chapterDuration * slide.weight) / slideWeightSum).toFixed(2));
      const slideEnd = isLast ? chapterEnd : Number((slideCursor + slideDur).toFixed(2));

      slideTimings.push({
        slideId: slide.id,
        chapterId: ch.id,
        chapterTitle: ch.title,
        mp3Filename: ch.mp3Filename,
        imagePath: slide.imagePath,
        label: slide.label,
        script: ch.script,
        startSec: Number(slideCursor.toFixed(2)),
        endSec: slideEnd,
        durationSec: Number((slideEnd - slideCursor).toFixed(2)),
        isClosingCard: ch.isClosingCard,
      });

      slideCursor = slideEnd;
    });

    cursor = chapterEnd;
  }

  return {
    totalDurationSec: Number(cursor.toFixed(2)),
    chapterTimings,
    slideTimings,
  };
}

export function formatTimecode(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}
