import type { MenuItem } from './types';

/**
 * Estimated nutrition for menu items. Values are derived from the item's macros and the
 * typical composition of its dish type, so they are guidance, not lab results.
 */

export interface NutritionFacts {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  satFat: number;
  sodium: number; // mg
  potassium: number; // mg
  calcium: number; // mg
  iron: number; // mg
  vitaminC: number; // mg
  vitaminA: number; // mcg RAE
  cholesterol: number; // mg
}

/** Daily values used for the percentage bars (FDA, adults, 2,000 kcal). */
export const DAILY_VALUE = {
  fiber: 28,
  sugar: 50,
  satFat: 20,
  sodium: 2300,
  potassium: 4700,
  calcium: 1300,
  iron: 18,
  vitaminC: 90,
  vitaminA: 900,
  cholesterol: 300,
} as const;

/** Per 100 kcal densities by dish profile. */
interface Profile {
  fiber: number; // g per g carbs
  sugar: number; // g per g carbs
  satFat: number; // g per g fat
  sodium: number;
  potassium: number;
  calcium: number;
  iron: number;
  vitaminC: number;
  vitaminA: number;
  chol: number; // mg per g protein
}

const P: Record<string, Profile> = {
  greens: { fiber: 0.22, sugar: 0.22, satFat: 0.2, sodium: 120, potassium: 190, calcium: 40, iron: 0.9, vitaminC: 14, vitaminA: 120, chol: 1.2 },
  fruit: { fiber: 0.11, sugar: 0.62, satFat: 0.35, sodium: 12, potassium: 150, calcium: 30, iron: 0.4, vitaminC: 12, vitaminA: 18, chol: 0.3 },
  milkCoffee: { fiber: 0, sugar: 0.8, satFat: 0.6, sodium: 45, potassium: 160, calcium: 120, iron: 0.1, vitaminC: 0.5, vitaminA: 30, chol: 2.6 },
  blackCoffee: { fiber: 0, sugar: 0, satFat: 0, sodium: 2, potassium: 115, calcium: 2, iron: 0, vitaminC: 0, vitaminA: 0, chol: 0 },
  freshDrink: { fiber: 0.03, sugar: 0.9, satFat: 0, sodium: 8, potassium: 60, calcium: 8, iron: 0.1, vitaminC: 9, vitaminA: 4, chol: 0 },
  pastry: { fiber: 0.04, sugar: 0.25, satFat: 0.58, sodium: 115, potassium: 30, calcium: 14, iron: 0.45, vitaminC: 0, vitaminA: 45, chol: 4 },
  sweet: { fiber: 0.05, sugar: 0.6, satFat: 0.5, sodium: 60, potassium: 60, calcium: 30, iron: 0.4, vitaminC: 1, vitaminA: 35, chol: 3.5 },
  toastEgg: { fiber: 0.07, sugar: 0.08, satFat: 0.35, sodium: 150, potassium: 75, calcium: 35, iron: 0.75, vitaminC: 1.5, vitaminA: 55, chol: 9 },
  riceIndo: { fiber: 0.03, sugar: 0.05, satFat: 0.3, sodium: 210, potassium: 55, calcium: 10, iron: 0.45, vitaminC: 1.2, vitaminA: 14, chol: 2.8 },
  noodlePasta: { fiber: 0.05, sugar: 0.07, satFat: 0.3, sodium: 190, potassium: 60, calcium: 18, iron: 0.6, vitaminC: 2, vitaminA: 22, chol: 2.6 },
  grill: { fiber: 0.06, sugar: 0.12, satFat: 0.3, sodium: 170, potassium: 115, calcium: 10, iron: 0.75, vitaminC: 3, vitaminA: 12, chol: 3.2 },
  seafood: { fiber: 0.04, sugar: 0.06, satFat: 0.22, sodium: 175, potassium: 120, calcium: 22, iron: 0.5, vitaminC: 2, vitaminA: 16, chol: 3.4 },
  fried: { fiber: 0.06, sugar: 0.05, satFat: 0.25, sodium: 180, potassium: 85, calcium: 14, iron: 0.45, vitaminC: 2.5, vitaminA: 6, chol: 2.2 },
  burgerPizza: { fiber: 0.06, sugar: 0.13, satFat: 0.42, sodium: 205, potassium: 60, calcium: 45, iron: 0.65, vitaminC: 1.2, vitaminA: 26, chol: 3 },
  bowl: { fiber: 0.1, sugar: 0.12, satFat: 0.22, sodium: 140, potassium: 120, calcium: 22, iron: 0.75, vitaminC: 5, vitaminA: 40, chol: 2.4 },
  plantProtein: { fiber: 0.14, sugar: 0.08, satFat: 0.15, sodium: 150, potassium: 120, calcium: 60, iron: 1.2, vitaminC: 3, vitaminA: 30, chol: 0 },
  soup: { fiber: 0.16, sugar: 0.35, satFat: 0.35, sodium: 260, potassium: 170, calcium: 25, iron: 0.4, vitaminC: 4, vitaminA: 380, chol: 0.5 },
};

const RULES: [RegExp, keyof typeof P][] = [
  [/manual brew/i, 'blackCoffee'],
  [/\blatte\b|cappuccino|macchiato|kopi susu|yoghurt drink|yogurt/i, 'milkCoffee'],
  [/infused|minuman segar/i, 'freshDrink'],
  [/acai|smoothie|granola|fruit spring/i, 'fruit'],
  [/soup/i, 'soup'],
  [/pancake|honey toast|cake|mousse|camilan/i, 'sweet'],
  [/salad|urap|sayur|vegetarian platter|lawar/i, 'greens'],
  [/tofu|hummus|vegan|mushroom satay|nasi campur vegetarian/i, 'plantProtein'],
  [/croissant|scone/i, 'pastry'],
  [/toast|omelette|scramble|sandwich|banh mi|brekkie|brunch|benedict|toastie/i, 'toastEgg'],
  [/pizza|burger/i, 'burgerPizza'],
  [/spaghetti|pomodoro|bakmi|noodle|dim sum/i, 'noodlePasta'],
  [/fish|seafood|surf/i, 'seafood'],
  [/nasi|rice|rendang/i, 'riceIndo'],
  [/goreng|katsu|chips|cordon bleu|bebek/i, 'fried'],
  [/bowl|poke|haloumi/i, 'bowl'],
  [/sate|grill|steak|barbeque|chicken|ayam|keluarga/i, 'grill'],
];

export function profileFor(name: string): keyof typeof P {
  for (const [re, p] of RULES) if (re.test(name)) return p;
  return 'bowl';
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Balinese dishes with sambal and grilled spice pastes carry more sodium. */
const SALTY = /sambal|balinese|bali|sate|lawar|nasi|rendang|bebek|barbeque|jimbaran/i;

export function nutritionFor(item: MenuItem): NutritionFacts {
  const pf = P[profileFor(item.name)];
  const k = item.kcal / 100;
  const fiber = Math.min(item.carbs * 0.45, item.carbs * pf.fiber);
  const sugar = Math.min(item.carbs - fiber, item.carbs * pf.sugar);
  const salty = SALTY.test(item.name) ? 1.35 : 1;
  return {
    kcal: item.kcal,
    protein: item.protein,
    carbs: item.carbs,
    fat: item.fat,
    fiber: r1(fiber),
    sugar: r1(sugar),
    satFat: r1(item.fat * pf.satFat),
    sodium: Math.round(pf.sodium * k * salty),
    potassium: Math.round(pf.potassium * k + item.protein * 4),
    calcium: Math.round(pf.calcium * k),
    iron: r1(pf.iron * k),
    vitaminC: Math.round(pf.vitaminC * k),
    vitaminA: Math.round(pf.vitaminA * k),
    cholesterol: Math.round(item.protein * pf.chol),
  };
}

export const MICRO_ROWS: { key: keyof typeof DAILY_VALUE; label: string; unit: string }[] = [
  { key: 'fiber', label: 'Fiber', unit: 'g' },
  { key: 'sugar', label: 'Sugar', unit: 'g' },
  { key: 'satFat', label: 'Saturated fat', unit: 'g' },
  { key: 'cholesterol', label: 'Cholesterol', unit: 'mg' },
  { key: 'sodium', label: 'Sodium', unit: 'mg' },
  { key: 'potassium', label: 'Potassium', unit: 'mg' },
  { key: 'calcium', label: 'Calcium', unit: 'mg' },
  { key: 'iron', label: 'Iron', unit: 'mg' },
  { key: 'vitaminC', label: 'Vitamin C', unit: 'mg' },
  { key: 'vitaminA', label: 'Vitamin A', unit: 'mcg' },
];

/** Google Maps links that need no API key. */
export function mapsSearchUrl(query: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
/** A recorded route opened as directions, start to finish through up to 8 waypoints. */
export function mapsRouteUrl(points: [number, number][], mode: 'walking' | 'bicycling' = 'walking') {
  if (points.length < 2) return mapsSearchUrl(points[0] ? points[0].join(',') : 'Bali');
  const pick = (i: number) => points[Math.round(i)].join(',');
  const n = Math.min(8, Math.max(0, points.length - 2));
  const way = Array.from({ length: n }, (_, i) => pick(((i + 1) * (points.length - 1)) / (n + 1))).join('|');
  return `https://www.google.com/maps/dir/?api=1&origin=${pick(0)}&destination=${pick(points.length - 1)}${way ? `&waypoints=${encodeURIComponent(way)}` : ''}&travelmode=${mode}`;
}
export function mapsDirectionsUrl(destination: string, mode: 'driving' | 'walking' = 'driving') {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&travelmode=${mode}`;
}
