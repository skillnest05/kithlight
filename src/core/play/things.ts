/** The ready-made pictures, in families of things that are easy to mix up. */
export const groups = {
  food: ['banana', 'coconut', 'mango', 'fish', 'rice', 'cup', 'kettle', 'spoon', 'pot'],
  animals: ['cow', 'elephant', 'rhino', 'hornbill', 'duck', 'hen', 'butterfly', 'cat'],
  nature: ['sun', 'moon', 'leaf', 'flower', 'lotus', 'tree', 'tealeaves', 'garland'],
  wear: [
    'comb',
    'toothbrush',
    'soap',
    'shirt',
    'sandals',
    'glasses',
    'hat',
    'umbrella',
    'stick',
    'cloth',
  ],
  house: [
    'lamp',
    'bed',
    'house',
    'clock',
    'key',
    'chair',
    'broom',
    'basket',
    'bucket',
    'tap',
    'medicine',
    'water',
  ],
  joy: ['book', 'radio', 'phone', 'newspaper', 'bell', 'drum', 'bicycle', 'boat'],
} as const;
export type Thing = (typeof groups)[keyof typeof groups][number];
export const THINGS: readonly Thing[] = Object.values(groups).flat();
export const groupOf = (thing: Thing): readonly Thing[] =>
  Object.values(groups).find((group) => (group as readonly Thing[]).includes(thing))!;

/** Sounds that the site makes itself, and the picture that belongs to each. */
export const SOUNDS = [
  'bell',
  'drum',
  'clock',
  'phone',
  'bicycle',
  'tap',
  'broom',
  'umbrella',
] as const;
export type Sound = (typeof SOUNDS)[number];

/** The usual steps of a day, and their pictures. */
export const STEPS = {
  wake: 'sun',
  teeth: 'toothbrush',
  wash: 'soap',
  comb: 'comb',
  dress: 'shirt',
  lamp: 'lamp',
  tea: 'cup',
  eat: 'rice',
  pill: 'medicine',
  read: 'newspaper',
  plants: 'bucket',
  sleep: 'bed',
} as const satisfies Record<string, Thing>;
export type Step = keyof typeof STEPS;
