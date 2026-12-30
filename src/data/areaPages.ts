export interface AreaPageConfig {
  slug: string;
  areaName: string;
  distanceLabel: string;
  travelTimeLabel: string;
  h1: string;
  answerQuestion: string;
  answerCapsule: string;
  highlights: { title: string; detail: string }[];
  landmarksNote: string;
}

export const AREA_PAGES: AreaPageConfig[] = [
  {
    slug: '/areas/tadepalligudem',
    areaName: 'Tadepalligudem',
    distanceLabel: '~18 km',
    travelTimeLabel: '~25 min via NH-16',
    h1: 'Herbal Beauty Salon & Telugu Bridal Makeup Near Tadepalligudem',
    answerQuestion: 'Does Hassi Herbal Beauty serve brides and clients from Tadepalligudem?',
    answerCapsule:
      'Yes. Hassi Herbal Beauty in Venkatarayapuram, Tanuku is ~25 minutes from Tadepalligudem via NH-16. We welcome brides for complimentary Mugurtham HD makeup trials at our private ladies-only studio and offer early-morning wedding venue dressing across Tadepalligudem.',
    highlights: [
      { title: 'Early-Morning Venue Travel', detail: '3 AM – 5 AM Telugu Mugurtham bridal HD makeup, Poola Jada, and Kanjeevaram draping.' },
      { title: 'Free Bridal Trial in Tanuku', detail: 'Short 25-minute drive from Tadepalligudem for your shade test and drape consultation.' },
      { title: 'Natural Herbal Pre-Bridal', detail: '3-visit nalugu glow prep designed for sensitive skin with zero harsh bleaches.' },
    ],
    landmarksNote: 'Clients regularly visit us from Tadepalligudem, Pentapadu, and surrounding wedding halls.',
  },
  {
    slug: '/areas/attili',
    areaName: 'Attili',
    distanceLabel: '~11 km',
    travelTimeLabel: '~18 min drive',
    h1: 'Ladies Herbal Salon & Bridal Makeup Near Attili, West Godavari',
    answerQuestion: 'How far is Hassi Herbal Beauty from Attili and do you take bridal bookings?',
    answerCapsule:
      'Our private ladies-only studio in Venkatarayapuram, Tanuku is about 11 km (~18 minutes) from Attili. Many clients from Attili book monthly herbal grooming combos, hair spas, and Telugu Mugurtham bridal packages with us, including venue dressing for early weddings.',
    highlights: [
      { title: '18-Minute Drive from Attili', detail: 'Easy access to our spotless ladies-only studio with zero crowded unisex wait times.' },
      { title: 'Transparent Salon Pricing', detail: 'Eyebrow threading ₹40, herbal cleanups from ₹249, and value grooming combos.' },
      { title: 'Pickup Perk on Herbal Shop', detail: 'Order skincare or hair oils online and claim complimentary eyebrow threading at pickup.' },
    ],
    landmarksNote: 'Serving clients and wedding venues across Attili, Relangi, and Velpur.',
  },
  {
    slug: '/areas/peravali',
    areaName: 'Peravali',
    distanceLabel: '~10 km',
    travelTimeLabel: '~16 min drive',
    h1: 'Herbal Beauty Parlour & Bridal Studio Near Peravali',
    answerQuestion: 'Can clients from Peravali book herbal facials or bridal makeup at Hassi Herbal Beauty?',
    answerCapsule:
      'Yes. Peravali is only 10 km (~16 minutes) from Hassi Herbal Beauty in Tanuku. Clients visit for Haldi-Sandal detan facials, threading, waxing, and hibiscus hair spas, while brides book our ₹8,999 Telugu Mugurtham HD makeup package with free trial.',
    highlights: [
      { title: 'Quick 16-Minute Commute', detail: 'Reserve your preferred 9:30 AM – 8:00 PM slot online with instant WhatsApp confirmation.' },
      { title: 'Single-Use Hygiene', detail: 'Fresh threads, disposable waxing spatulas, sanitized tools, and freshly mixed herbal packs.' },
      { title: 'Wedding Venue Dressing', detail: 'Available for early-morning Mugurtham and reception makeup bookings in Peravali.' },
    ],
    landmarksNote: 'Welcoming ladies and brides from Peravali, Khandavalli, and Mukkamala.',
  },
  {
    slug: '/areas/velpur-road',
    areaName: 'Velpur Road',
    distanceLabel: '~2 km',
    travelTimeLabel: '~5–8 min in Tanuku',
    h1: 'Ladies Herbal Beauty Studio Near Velpur Road, Tanuku',
    answerQuestion: 'Where is the nearest ladies-only herbal beauty salon to Velpur Road, Tanuku?',
    answerCapsule:
      'Hassi Herbal Beauty is located just 5–8 minutes away in Venkatarayapuram, Near Rashtrapati Road, Tanuku (534211). We offer transparent prices, 100% ladies-only privacy, herbal facials from ₹249, eyebrow threading at ₹40, and free local delivery on herbal shop orders of ₹699+.',
    highlights: [
      { title: '5 Minutes from Velpur Road', detail: 'Open daily 9:30 AM – 8:00 PM with easy slot booking via website or WhatsApp.' },
      { title: 'Free Local Delivery ₹699+', detail: 'Cash on Delivery across Velpur Road, Sajjapuram, and Narendra Centre.' },
      { title: 'Free Threading at Pickup', detail: 'Pick up fresh Kumkumadi oil, ubtan, or hair oil and get ₹40 threading free.' },
    ],
    landmarksNote: 'Serving Velpur Road, Sajjapuram, Venkatarayapuram, and Narendra Centre in Tanuku.',
  },
];

export function getAreaPage(path: string): AreaPageConfig | undefined {
  return AREA_PAGES.find((a) => a.slug === path);
}
