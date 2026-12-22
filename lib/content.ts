import { siteConfig } from './config';

export type ContentSection = {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
};

export type Policy = {
  slug: string;
  eyebrow: string;
  title: string;
  summary: string;
  updated: string;
  sections: ContentSection[];
};

const UPDATED = '22 December 2026';

export const policies: Record<string, Policy> = {
  shipping: {
    slug: 'shipping',
    eyebrow: 'DIOC policies',
    title: 'Shipping & delivery',
    summary: 'How DIOC confirms, packages and delivers orders across Kenya.',
    updated: UPDATED,
    sections: [
      {
        heading: 'Where we deliver',
        paragraphs: [
          'DIOC currently delivers within Kenya only. We do not yet offer international shipping.',
          'Delivery is arranged after your order has been confirmed through our WhatsApp client-care team, so that stock, the delivery address and any delivery fee are agreed before dispatch.',
        ],
      },
      {
        heading: 'Delivery fees',
        paragraphs: [
          'Complimentary delivery applies to orders of KES 20,000 and above.',
          'For orders below KES 20,000, the delivery fee depends on your location and is confirmed on WhatsApp before you pay. The fee is shown separately from the price of the pieces in your bag.',
        ],
      },
      {
        heading: 'Delivery timelines',
        bullets: [
          'Nairobi: usually 1 to 3 business days after order confirmation and payment.',
          'Other counties: usually 2 to 5 business days after confirmation and payment.',
          'Remote or upcountry locations may take slightly longer depending on courier schedules.',
          'Orders confirmed on weekends or public holidays are processed on the next business day.',
        ],
      },
      {
        heading: 'Confirmation and tracking',
        paragraphs: [
          'Once your order is confirmed, we share payment instructions and the expected dispatch date on WhatsApp. When your parcel is handed to our rider or courier partner, we share the tracking details or rider contact with you.',
          'Please provide an accurate phone number, county, town and delivery instructions. If a delivery fails because the details provided were incorrect or the parcel is refused, a re-delivery fee may apply.',
        ],
      },
      {
        heading: 'Receiving your order',
        paragraphs: [
          'Please inspect your parcel when it arrives and check that the pieces, sizes and colours match your confirmed order. If anything is missing, damaged or incorrect, contact us on WhatsApp within 48 hours of delivery with photographs so that we can resolve it quickly.',
        ],
      },
    ],
  },
  returns: {
    slug: 'returns',
    eyebrow: 'DIOC policies',
    title: 'Returns & exchanges',
    summary: 'Our approach to exchanges, faulty items and returns within Kenya.',
    updated: UPDATED,
    sections: [
      {
        heading: 'Our returns window',
        paragraphs: [
          'We want you to love every DIOC piece. If something is not right, you may request an exchange or return within 7 days of receiving your order.',
          'To be eligible, the item must be unworn, unwashed, unused and in its original condition with all tags, labels and packaging intact. Please keep proof of purchase or your WhatsApp order confirmation.',
        ],
      },
      {
        heading: 'Items that cannot be returned',
        bullets: [
          'Items marked as final sale or clearly reduced for clearance, unless they are faulty.',
          'Earrings, intimate apparel and other hygiene-sensitive items, unless they are faulty.',
          'Items that have been worn, washed, altered, damaged or returned without their original tags or packaging.',
        ],
      },
      {
        heading: 'How to start an exchange or return',
        bullets: [
          'Message us on WhatsApp with your name, order details and the reason for the return or exchange.',
          'Send clear photographs of the item, including tags and packaging, if the item is faulty or incorrect.',
          'Wait for our team to confirm the return address and instructions before sending anything back.',
          'Once the item is received and inspected, we will arrange your exchange, refund or store credit.',
        ],
      },
      {
        heading: 'Return delivery costs',
        paragraphs: [
          'For change-of-mind returns and size exchanges, the customer is responsible for the cost of returning the item to DIOC. We will deliver the replacement size or item to you using our standard delivery arrangements.',
          'If you received a faulty, damaged or incorrect item, contact us within 48 hours of delivery with photographs. DIOC will cover the return delivery cost and arrange a replacement or refund, subject to availability.',
        ],
      },
      {
        heading: 'Refunds',
        paragraphs: [
          'Approved refunds are processed within 5 to 10 business days after the returned item has been inspected. Refunds are sent through the original payment method where possible, or as a DIOC store credit if agreed with you. Delivery fees are only refunded when the item was faulty or the wrong item was sent.',
        ],
      },
    ],
  },
  payments: {
    slug: 'payments',
    eyebrow: 'DIOC policies',
    title: 'Payment information',
    summary: 'How payment works for DIOC orders placed through WhatsApp.',
    updated: UPDATED,
    sections: [
      {
        heading: 'No online checkout payment',
        paragraphs: [
          'The DIOC website is a catalogue and order-enquiry storefront. It does not collect card details or initiate mobile-money payments online. Every order is confirmed personally through our WhatsApp client-care team.',
        ],
      },
      {
        heading: 'How to pay',
        bullets: [
          'Send your bag or enquiry through WhatsApp and wait for our team to confirm stock, price and delivery.',
          'Once confirmed, we share the approved payment instructions directly from our official WhatsApp number: +254 753 672 051.',
          'Pay using the payment method agreed with our team, such as the M-Pesa or bank details provided in that confirmed conversation.',
          'Send your payment confirmation message or screenshot on WhatsApp so that we can verify it and arrange dispatch.',
        ],
      },
      {
        heading: 'Staying safe',
        paragraphs: [
          'Never send money to a number or account that has not been confirmed by our official DIOC WhatsApp number. We will never ask for your M-Pesa PIN, card PIN, full card number or online banking password.',
          'All prices are shown in Kenyan Shillings (KES). If you receive a suspicious message claiming to be from DIOC, please call or message us on +254 753 672 051 before making any payment.',
        ],
      },
    ],
  },
  terms: {
    slug: 'terms',
    eyebrow: 'DIOC policies',
    title: 'Terms & conditions',
    summary: 'The terms that apply when you browse the DIOC website or place an order.',
    updated: UPDATED,
    sections: [
      {
        heading: 'About these terms',
        paragraphs: [
          'These terms govern your use of the DIOC website and any order you place with DIOC through our WhatsApp client-care team. By browsing the website or confirming an order, you agree to these terms.',
        ],
      },
      {
        heading: 'Products and pricing',
        bullets: [
          'All prices are displayed in Kenyan Shillings (KES) and may change without notice.',
          'Products are subject to availability. Adding an item to your bag does not reserve it until our team confirms your order.',
          'We take care to display colours and details accurately, but screens and photography can vary slightly from the actual product.',
          'Sale prices are valid while the item remains marked as reduced and in stock, or for the period stated in our communications.',
        ],
      },
      {
        heading: 'Orders and acceptance',
        paragraphs: [
          'Submitting your bag through WhatsApp starts an order conversation. An order is only accepted when our team confirms availability, the delivery fee and the total, and you complete payment as instructed. We may decline or cancel an order if an item is unavailable, if the delivery details cannot be verified, or if we suspect fraud.',
        ],
      },
      {
        heading: 'Delivery, returns and privacy',
        paragraphs: [
          'Delivery is governed by our Shipping & delivery policy, and exchanges or returns are governed by our Returns & exchanges policy. How we handle personal information is described in our Privacy policy.',
        ],
      },
      {
        heading: 'Intellectual property',
        paragraphs: [
          'The DIOC name, logo, website design, photographs, written content and product imagery are owned by or licensed to DIOC. You may not copy, reproduce or use them for commercial purposes without our written permission.',
        ],
      },
      {
        heading: 'Liability and governing law',
        paragraphs: [
          'We take reasonable care to keep the website accurate and available, but we do not guarantee that it will be uninterrupted or free from errors. To the extent permitted by law, DIOC is not liable for indirect or consequential losses arising from use of the website.',
          'These terms are governed by the laws of Kenya, and any dispute will be handled by the competent courts of Kenya.',
        ],
      },
      {
        heading: 'Contact',
        paragraphs: [
          `Questions about these terms can be sent to our team on WhatsApp, by email at ${siteConfig.supportEmail}, or by calling ${siteConfig.phoneDisplay}.`,
        ],
      },
    ],
  },
  privacy: {
    slug: 'privacy',
    eyebrow: 'DIOC policies',
    title: 'Privacy policy',
    summary: 'How DIOC collects, uses and protects your personal information.',
    updated: UPDATED,
    sections: [
      {
        heading: 'Who we are',
        paragraphs: [
          `DIOC is a fashion retail business in Kenya. For the purposes of the Kenya Data Protection Act, 2019, DIOC is the data controller for the personal information described in this policy. You can reach us on WhatsApp, call ${siteConfig.phoneDisplay}, or email ${siteConfig.supportEmail}.`,
        ],
      },
      {
        heading: 'Information we collect',
        bullets: [
          'Contact and order details you share with us, such as your name, phone number, email address, delivery location and order preferences.',
          'Messages you send through WhatsApp, email, our contact form or phone calls.',
          'Shopping bag and wishlist choices stored locally in your browser on your device. These stay on your device and are not sent to us until you choose to share your bag on WhatsApp.',
          'Basic technical information such as pages visited and general device or browser information that our hosting provider may record to keep the site secure and reliable.',
        ],
      },
      {
        heading: 'How we use your information',
        bullets: [
          'To respond to enquiries and provide customer care.',
          'To confirm, package, deliver and support your orders.',
          'To arrange delivery with couriers and riders.',
          'To keep records for accounting, fraud prevention and legal compliance.',
          'To improve our website, products and service.',
        ],
      },
      {
        heading: 'Legal basis',
        paragraphs: [
          'We process personal information with your consent when you contact us or place an order, to perform our contract with you, to comply with legal obligations, and for legitimate business purposes such as keeping our services secure and preventing fraud.',
        ],
      },
      {
        heading: 'Sharing your information',
        paragraphs: [
          'We share information only as needed to run our service: with delivery partners, hosting and communication providers, payment providers where relevant, and professional advisers. We do not sell your personal information. We may disclose information where required by law or to protect our rights.',
          'WhatsApp and email are provided by third parties, so messages you send through them are also handled under those providers\' own terms and privacy policies.',
        ],
      },
      {
        heading: 'Retention and security',
        paragraphs: [
          'We keep personal information only for as long as needed for the purposes described above, including any record-keeping required by law. We use reasonable organisational and technical safeguards to protect it, though no method of transmission over the internet is completely secure.',
        ],
      },
      {
        heading: 'Your rights',
        paragraphs: [
          'Under the Data Protection Act, 2019 you may have the right to access the personal information we hold about you, request correction or deletion, object to certain processing, request portability, withdraw consent, and complain to the Office of the Data Protection Commissioner in Kenya.',
          `To exercise any of these rights, contact us on WhatsApp, call ${siteConfig.phoneDisplay}, or email ${siteConfig.supportEmail}. We may need to verify your identity before acting on a request.`,
        ],
      },
      {
        heading: 'Children and changes',
        paragraphs: [
          'Our website is intended for adults. Children should not submit personal information to us directly; orders for children\'s items should be placed by a parent or guardian.',
          'We may update this policy from time to time. The latest version will always be published on this page with its update date.',
        ],
      },
    ],
  },
};

export type JournalPost = {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  date: string;
  readTime: string;
  image: string;
  imageAlt: string;
  paragraphs: string[];
};

export const journalPosts: JournalPost[] = [
  {
    slug: 'notes-from-the-atelier',
    title: 'Notes from the atelier',
    excerpt: 'A glimpse into how a DIOC collection comes together, from cloth to finishing.',
    category: 'Behind the seams',
    date: '15 December 2026',
    readTime: '4 min read',
    image: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1600&q=85',
    imageAlt: 'Fabric and tailoring details in an atelier',
    paragraphs: [
      'Every collection begins with a small set of questions. How will this piece be worn? What should it feel like after a long day? Can it move from a workday to an evening without effort? The answers shape everything from silhouette to seam placement.',
      'We start with cloth: swatches are examined in daylight, handled, and compared for weight and drape. A fabric that photographs well but creases poorly or feels heavy in heat is set aside. The pieces that make it into a DIOC edit must be comfortable enough for real life.',
      'Fit sessions are deliberately slow. We check how a collar sits when the wearer turns, how a waistband behaves when seated, and whether a hem catches at the ankle. Small adjustments of a centimetre or two often make the difference between a garment that is worn once and one that is reached for constantly.',
      'Finishing details are kept purposeful. Clean seams, considered closures and a restrained palette allow each piece to work with what you already own. The goal is not novelty for its own sake, but clothes that feel quietly complete.',
    ],
  },
  {
    slug: 'a-wardrobe-in-considered-shades',
    title: 'A wardrobe in considered shades',
    excerpt: 'Why the right neutral is never simply neutral.',
    category: 'Style notes',
    date: '2 December 2026',
    readTime: '3 min read',
    image: 'https://images.unsplash.com/photo-1525507119028-ed4c629a60a3?auto=format&fit=crop&w=1600&q=85',
    imageAlt: 'Minimal neutral clothing hanging in a wardrobe',
    paragraphs: [
      'Neutrals are often treated as a safe default, but the difference between a wardrobe that feels flat and one that feels deliberate comes down to tone and texture. Ivory, sand, espresso, charcoal and stone all sit under the neutral umbrella, yet each reflects light differently against the skin.',
      'Build depth by mixing temperature rather than adding more colour. A warm cream sits beautifully beside cool slate grey, and deep chocolate adds weight to pale beige without introducing a loud contrast. The result is a palette that feels rich while remaining easy to combine.',
      'Texture does the rest. Smooth cotton, brushed knitwear, crisp poplin and soft leather all read differently even in the same shade. A monochrome outfit in three textures is far more interesting than a single flat fabric.',
      'When you are unsure, repeat one shade twice in different weights: a stone trouser with a similar-toned knit, finished with a darker belt or bag. Repetition creates calm, and a single darker accent gives the eye somewhere to rest.',
    ],
  },
  {
    slug: 'the-new-ease-of-tailoring',
    title: 'The new ease of tailoring',
    excerpt: 'A quiet guide to balance, proportion and pieces that stay with you.',
    category: 'Style notes',
    date: '18 November 2026',
    readTime: '4 min read',
    image: 'https://images.unsplash.com/photo-1485230895905-ec40ba36b9bc?auto=format&fit=crop&w=1600&q=85',
    imageAlt: 'Tailored neutral outfit photographed in soft daylight',
    paragraphs: [
      'Tailoring used to be associated with rules: the structured shoulder, the nipped waist, the suit reserved for formal occasions. Today the most compelling tailoring feels lighter and more personal. It is built around ease, movement and the way you actually live.',
      'The starting point is proportion. A well-cut blazer that finishes just below the hip can transform simple trousers and a vest or T-shirt. High-waisted trousers lengthen the leg when paired with a cropped layer, while a longer, relaxed jacket works best with a slim or straight base.',
      'Fabric matters as much as shape. A fluid wool blend, a crisp cotton poplin or a textured linen each behaves differently through the day. Choose a cloth that holds its structure without feeling heavy, especially in warm weather.',
      'Finally, resist the urge to over-style. One precise piece, such as a sharply tailored trouser or a clean, collarless jacket, is enough to give an outfit intention. Let the rest of your wardrobe answer quietly.',
      'Our advice is simple: invest in pieces that fit your shoulders and waist first, then have the hem adjusted to your preferred shoe height. Good tailoring should feel like a second skin, not a costume.',
    ],
  },
];

export const faqs: { question: string; answer: string }[] = [
  {
    question: 'How do I place an order?',
    answer: 'Add the pieces you want to your bag, choose your size and colour, then open the bag and select "Send bag via WhatsApp". Our team will confirm availability, delivery and the total before sharing payment instructions.',
  },
  {
    question: 'Do I need an account to shop?',
    answer: 'No account or password is needed. Your bag and wishlist are saved locally in your browser on this device, and every order is handled personally through WhatsApp client care.',
  },
  {
    question: 'Where do you deliver and how long does it take?',
    answer: 'We currently deliver within Kenya only. Orders in Nairobi usually arrive within 1 to 3 business days after confirmation and payment, while other counties usually take 2 to 5 business days. Remote locations may take a little longer.',
  },
  {
    question: 'How much does delivery cost?',
    answer: 'Delivery is complimentary for orders of KES 20,000 and above. For orders below that amount, the delivery fee depends on your location and is confirmed on WhatsApp before you pay.',
  },
  {
    question: 'How do I pay for my order?',
    answer: 'The website does not take online payments. Once your order is confirmed on WhatsApp, our team shares the approved payment instructions. Always confirm payment details with our official number, +254 753 672 051, before sending money.',
  },
  {
    question: 'What if an item I want is sold out?',
    answer: 'Sold-out pieces cannot be added to your bag. You can still contact us on WhatsApp to ask about a similar piece or whether a size will return.',
  },
  {
    question: 'Can I exchange or return an item?',
    answer: 'Yes. Unworn items with their original tags and packaging can be returned or exchanged within 7 days of delivery, subject to our Returns & exchanges policy. Faulty or incorrect items should be reported within 48 hours with photographs.',
  },
  {
    question: 'How do I choose the right size?',
    answer: 'Our Size guide includes body measurements for women, men and kids, plus tips on measuring yourself. If you are between sizes or unsure about a particular style, message us on WhatsApp and we will help.',
  },
];

export type SizeRow = { size: string; measurements: string[] };

export const sizeGuide: {
  women: { columns: string[]; rows: SizeRow[] };
  men: { columns: string[]; rows: SizeRow[] };
  kids: { columns: string[]; rows: SizeRow[] };
} = {
  women: {
    columns: ['Size', 'Bust (cm)', 'Waist (cm)', 'Hips (cm)'],
    rows: [
      { size: 'XS / UK 6', measurements: ['80 - 83', '62 - 65', '87 - 90'] },
      { size: 'S / UK 8', measurements: ['84 - 87', '66 - 69', '91 - 94'] },
      { size: 'M / UK 10', measurements: ['88 - 91', '70 - 73', '95 - 98'] },
      { size: 'L / UK 12', measurements: ['92 - 97', '74 - 79', '99 - 104'] },
      { size: 'XL / UK 14', measurements: ['98 - 103', '80 - 85', '105 - 110'] },
      { size: 'XXL / UK 16', measurements: ['104 - 109', '86 - 91', '111 - 116'] },
    ],
  },
  men: {
    columns: ['Size', 'Chest (cm)', 'Waist (cm)'],
    rows: [
      { size: 'S', measurements: ['86 - 91', '71 - 76'] },
      { size: 'M', measurements: ['92 - 97', '77 - 82'] },
      { size: 'L', measurements: ['98 - 103', '83 - 88'] },
      { size: 'XL', measurements: ['104 - 109', '89 - 94'] },
      { size: 'XXL', measurements: ['110 - 115', '95 - 100'] },
    ],
  },
  kids: {
    columns: ['Size', 'Approx. age', 'Height (cm)'],
    rows: [
      { size: '2 - 3Y', measurements: ['2 - 3 years', '92 - 98'] },
      { size: '4 - 5Y', measurements: ['4 - 5 years', '104 - 110'] },
      { size: '6 - 7Y', measurements: ['6 - 7 years', '116 - 122'] },
      { size: '8 - 9Y', measurements: ['8 - 9 years', '128 - 134'] },
      { size: '10 - 11Y', measurements: ['10 - 11 years', '140 - 146'] },
      { size: '12 - 13Y', measurements: ['12 - 13 years', '152 - 158'] },
    ],
  },
};
