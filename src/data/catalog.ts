import { FitPassport, GarmentSKU } from '../types/fit';

export const DEFAULT_FIT_PASSPORT: FitPassport = {
  tier: 1,
  accuracy_pct: 85,
  height_cm: 180,
  weight_kg: 74,
  torso_build: 'Athletic',
  default_preference: 'oversized',
  chest_cm: 100.0,
  shoulder_cm: 45.0,
  arm_length_cm: 61.2,
  torso_length_cm: 65.7,
  saved_closet_ids: [],
  updated_at: '2026-12-04T09:00:00.000Z',
};

export const SAMPLE_PRESETS: Record<'oversized_tee' | 'slim_oxford', GarmentSKU> = {
  oversized_tee: {
    id: 'sample-heavyweight-oversized-tee',
    brand: 'SAMPLE PRESET',
    title: 'Heavyweight Oversized Tee',
    subtitle: 'Drop-Shoulder Boxy Block · Half-Sleeve T-Shirt',
    category: 'tshirt',
    sleeve_style: 'half-sleeve',
    fabric_profile: 'heavy-cotton',
    default_intended_fit: 'oversized',
    gsm: 280,
    style_tags: ['Drop Shoulder', 'Boxy Streetwear Cut'],
    sizes: [
      { size: 'XS', chest_cm: 106, shoulder_cm: 49.5, sleeve_cm: 21.5, length_cm: 69.0 },
      { size: 'S', chest_cm: 111, shoulder_cm: 51.5, sleeve_cm: 22.5, length_cm: 71.0 },
      { size: 'M', chest_cm: 116, shoulder_cm: 53.5, sleeve_cm: 23.5, length_cm: 73.0 },
      { size: 'L', chest_cm: 121, shoulder_cm: 55.5, sleeve_cm: 24.5, length_cm: 75.0 },
      { size: 'XL', chest_cm: 126, shoulder_cm: 57.5, sleeve_cm: 25.5, length_cm: 77.0 },
      { size: 'XXL', chest_cm: 132, shoulder_cm: 59.5, sleeve_cm: 26.5, length_cm: 78.5 },
    ],
  },
  slim_oxford: {
    id: 'sample-slim-oxford-shirt',
    brand: 'SAMPLE PRESET',
    title: 'Slim Oxford Shirt',
    subtitle: 'Tailored Collar & Cuff Block · Full-Sleeve Woven Shirt',
    category: 'shirt',
    sleeve_style: 'full-sleeve',
    fabric_profile: 'non-stretch',
    default_intended_fit: 'slim',
    gsm: 195,
    style_tags: ['Structured Collar', 'Tailored Shoulder'],
    sizes: [
      { size: 'XS', chest_cm: 96, shoulder_cm: 42.0, sleeve_cm: 60.5, length_cm: 70.0 },
      { size: 'S', chest_cm: 101, shoulder_cm: 43.5, sleeve_cm: 61.5, length_cm: 71.5 },
      { size: 'M', chest_cm: 105, shoulder_cm: 45.0, sleeve_cm: 62.5, length_cm: 73.0 },
      { size: 'L', chest_cm: 110, shoulder_cm: 46.5, sleeve_cm: 63.5, length_cm: 74.5 },
      { size: 'XL', chest_cm: 116, shoulder_cm: 48.5, sleeve_cm: 64.5, length_cm: 76.0 },
      { size: 'XXL', chest_cm: 122, shoulder_cm: 50.5, sleeve_cm: 65.5, length_cm: 77.5 },
    ],
  },
};
