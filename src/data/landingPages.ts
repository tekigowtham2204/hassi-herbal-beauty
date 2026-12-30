import type { ServiceCategory } from '../types';

export interface LandingPageConfig {
  slug: string;
  navLabel: string;
  category: ServiceCategory;
  eyebrow: string;
  h1: string;
  answerQuestion: string;
  answerCapsule: string;
  heroImage: string;
  heroAlt: string;
  highlights: { title: string; detail: string }[];
  processSteps?: { step: string; detail: string }[];
  faqIds: string[];
}

export const SERVICE_LANDING_PAGES: LandingPageConfig[] = [
  {
    slug: '/bridal-makeup-tanuku',
    navLabel: 'Bridal Makeup',
    category: 'bridal',
    eyebrow: 'Telugu Bridal Studio · Tanuku, AP',
    h1: 'Telugu Mugurtham Bridal HD Makeup in Tanuku',
    answerQuestion: 'What is included in Telugu bridal HD makeup at Hassi Herbal Beauty?',
    answerCapsule:
      'Our Signature Telugu Mugurtham Bridal HD Package (₹8,999) includes sweat-resistant HD skin finish, waterproof eye makeup, Kanjeevaram pattu saree pre-pleating and draping, fresh jasmine Poola Jada hairdo setting, and a complimentary bridal trial consultation at our private ladies-only studio in Venkatarayapuram, Tanuku.',
    heroImage: '/images/bridal-portrait.jpg',
    heroAlt: 'Traditional Telugu bride wearing fresh jasmine Poola Jada and HD glow makeup in Tanuku',
    highlights: [
      { title: 'Free Bridal Trial Included', detail: 'Preview your base shade, eye look, and drape before your wedding date.' },
      { title: 'Early-Morning Mugurtham Slots', detail: 'Venue dressing available across Tanuku, Attili, Peravali, and Tadepalligudem.' },
      { title: 'Camera-Ready Waterproof Finish', detail: 'Built to withstand West Godavari humidity and bright stage lights for 12+ hours.' },
    ],
    processSteps: [
      { step: 'Visit 1 (25–30 Days Before)', detail: 'Gentle herbal detan, skin barrier prep, and bridal makeup consultation.' },
      { step: 'Visit 2 (10–14 Days Before)', detail: 'Full herbal facial, threading, waxing, and hair spa nourishment.' },
      { step: 'Visit 3 (2–3 Days Before)', detail: 'Bridal nalugu glow cleanup, pattu saree pre-pleating, and final shade check.' },
    ],
    faqIds: ['faq-bridal-trial', 'faq-early-mugurtham', 'faq-poola-jada-draping', 'faq-advance-booking-bridal'],
  },
  {
    slug: '/herbal-facials-tanuku',
    navLabel: 'Herbal Facials',
    category: 'facials',
    eyebrow: 'Natural Skincare · Tanuku, AP',
    h1: 'Herbal Facials & Sun Tan Removal in Tanuku',
    answerQuestion: 'Which herbal facial is best and how much does it cost in Tanuku?',
    answerCapsule:
      'Herbal cleanups and detan treatments at Hassi Herbal Beauty start at ₹249. For fast sun-tan relief in West Godavari heat, choose our 25-minute Haldi-Sandal Detan. For acne-prone or sensitive skin, our Neem & Tulsi Anti-Acne Facial calms breakouts gently without harsh chemical bleaches.',
    heroImage: '/images/hero-portrait.jpg',
    heroAlt: 'Glowing herbal facial skincare results at Hassi Herbal Beauty Tanuku',
    highlights: [
      { title: 'Zero Harsh Bleaches', detail: 'Fresh botanical packs mixed per skin type with patch-test care for sensitive skin.' },
      { title: 'Transparent INR Pricing', detail: 'Every duration and exact price is published upfront with zero surprise add-ons.' },
      { title: 'First-Visit 20% Offer', detail: 'Apply our active revival coupon code from the top banner on any herbal facial.' },
    ],
    faqIds: ['faq-facial-starting-price', 'faq-herbal-safety', 'faq-summer-tan-facial', 'faq-hygiene-protocol'],
  },
  {
    slug: '/hair-care-spa-tanuku',
    navLabel: 'Hair Care & Spa',
    category: 'hair',
    eyebrow: 'Botanical Hair Studio · Tanuku, AP',
    h1: 'Herbal Haircuts, Hair Spa & Oil Rituals in Tanuku',
    answerQuestion: 'What hair care and herbal spa treatments are available in Tanuku?',
    answerCapsule:
      'Hassi Herbal Beauty offers tailored ladies haircuts, hibiscus and bhringraj deep-conditioning hair spas, warm herbal oil massages, and natural henna conditioning in a private Tanuku studio. Treatments target hair fall, dryness, and frizz caused by hard water and coastal humidity.',
    heroImage: '/images/product-oil.jpg',
    heroAlt: 'Hibiscus herbal hair oil ritual and hair spa care at Hassi Herbal Beauty Tanuku',
    highlights: [
      { title: 'Hair-Fall & Frizz Focus', detail: 'Hibiscus, bhringraj, and aloe nourish roots without stripping natural oils.' },
      { title: 'Private Ladies-Only Setting', detail: 'Comfortable hair washes, trims, and oil rituals away from crowded unisex salons.' },
      { title: 'Take-Home Herbal Oils', detail: 'Pair in-salon spa visits with fresh botanical hair oils picked up with free threading.' },
    ],
    faqIds: ['faq-ladies-only', 'faq-booking-flow', 'faq-pickup-perk', 'faq-salon-hours'],
  },
  {
    slug: '/threading-waxing-tanuku',
    navLabel: 'Threading & Waxing',
    category: 'brows_wax',
    eyebrow: 'Gentle Grooming · Tanuku, AP',
    h1: 'Eyebrow Threading & Herbal Waxing in Tanuku',
    answerQuestion: 'How much does eyebrow threading and waxing cost in Tanuku?',
    answerCapsule:
      'Precision eyebrow threading is ₹40 (10 minutes) and upper lip threading is ₹30 at Hassi Herbal Beauty, Venkatarayapuram, Tanuku. We follow a strict single-use hygiene protocol with fresh cotton threads, sterilized tools, disposable spatulas, and cooling aloe soothing gel after every session.',
    heroImage: '/images/product-jar.jpg',
    heroAlt: 'Gentle herbal skincare soothing care after threading and waxing in Tanuku',
    highlights: [
      { title: 'Single-Use Hygiene', detail: 'Fresh threads, disposable spatulas, sanitized tweezers, and clean towels every visit.' },
      { title: 'Symmetry-First Shaping', detail: 'Gentle arch mapping designed to match your natural brow bone and face shape.' },
      { title: 'Free Threading With Pickup', detail: 'Order from our Herbal Shop with Tanuku in-salon pickup to get ₹40 threading free.' },
    ],
    faqIds: ['faq-threading-price', 'faq-hygiene-protocol', 'faq-pickup-perk', 'faq-monthly-combos'],
  },
];

export function getLandingPage(path: string): LandingPageConfig | undefined {
  return SERVICE_LANDING_PAGES.find((lp) => lp.slug === path);
}
