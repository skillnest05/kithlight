import { LANGUAGES, type Language } from '../core/languages.ts';

/** Messages on the phone. They hold no name and no medicine, because the server knows neither. */
const lines = {
  reminder: [
    'It is time for something in your day.',
    'आपके दिन में कुछ करने का समय है।',
    'আপোনাৰ দিনটোৰ এটা কামৰ সময় হৈছে।',
    'আপনার দিনের একটি কাজের সময় হয়েছে।',
    'तपाईंको दिनको एउटा कामको समय भयो।',
  ],
  missed: [
    'Something was not confirmed. Please have a look.',
    'किसी बात की पुष्टि नहीं हुई। कृपया देखें।',
    'এটা কথা নিশ্চিত হোৱা নাই। অনুগ্ৰহ কৰি চাওক।',
    'একটি বিষয় নিশ্চিত হয়নি। অনুগ্রহ করে দেখুন।',
    'एउटा कुरा पुष्टि भएको छैन। कृपया हेर्नुहोस्।',
  ],
  help: [
    'Help is wanted. Please call or visit.',
    'मदद चाहिए। कृपया फ़ोन करें या मिलने जाएँ।',
    'সহায় লাগে। অনুগ্ৰহ কৰি ফোন কৰক বা যাওক।',
    'সাহায্য দরকার। অনুগ্রহ করে ফোন করুন বা যান।',
    'मद्दत चाहियो। कृपया फोन गर्नुहोस् वा भेट्नुहोस्।',
  ],
  quiet: [
    'There was no sign from the tablet for two days.',
    'दो दिन से टैबलेट से कोई संकेत नहीं आया।',
    'দুদিন ধৰি টেবলেটৰ পৰা কোনো সংকেত অহা নাই।',
    'দুই দিন ধরে ট্যাবলেট থেকে কোনো সাড়া নেই।',
    'दुई दिनदेखि ट्याब्लेटबाट कुनै सङ्केत आएको छैन।',
  ],
} as const;
export type Topic = keyof typeof lines;
export const pushText = (topic: Topic, language: string): string =>
  lines[topic][Math.max(0, LANGUAGES.indexOf(language as Language))]!;
