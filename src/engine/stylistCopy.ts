import {
  DrapeVisualTag,
  FabricProfile,
  FitPreference,
  FitVerdict,
  GarmentCategory,
  GarmentFitAnalysis,
  SizeLabel,
  SizeStatusTag,
} from '../types/fit';

const SIZE_ORDER: SizeLabel[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

/**
 * Returns the physical tightness threshold (in cm of effective chest ease)
 * below or at which a garment physically chokes/clings or pulls buttons.
 * - T-Shirt (standard cotton knit): <= +1.5 cm
 * - Shirt (standard woven non-stretch): <= +4.5 cm (shifted down by 2.0 cm to <= +2.5 cm for Stretchy Blend)
 */
export function getPhysicalTightChestThresholdCm(
  category: GarmentCategory,
  fabricProfile: FabricProfile
): number {
  if (category === 'shirt') {
    return fabricProfile === 'slight-stretch' ? 2.5 : 4.5;
  }
  return 1.5;
}

/**
 * Computes the honest plain-English 3D drape tag with zero derived radial air-gap numbers.
 * Trigger physical skin-tight cling & stomach ride-up ONLY when actual physical chest ease <= 1.0 cm.
 */
export function getDrapeVisualTag(effectiveChestEaseCm: number): DrapeVisualTag {
  if (effectiveChestEaseCm <= 1.0) {
    return 'PHYSICALLY TIGHT · RIDES UP';
  }
  if (effectiveChestEaseCm <= 8.0) {
    return 'FITTED CLOSE';
  }
  if (effectiveChestEaseCm <= 14.5) {
    return 'RELAXED ROOM';
  }
  return 'BOXY DRAPE';
}

/**
 * Classifies a size into a truthful 1-2 word status tag for the XS-XXL buttons
 * strictly from THAT size's own actual ease deltas (never index-based!):
 * 'Best Pick' | 'Alt Look' | 'Snug' | 'Loose' | 'Too Tight' | 'Too Small' | 'Too Huge'
 */
export function classifySizeStatusTag(
  verdict: Pick<
    FitVerdict,
    | 'size'
    | 'effective_chest_ease_cm'
    | 'target_ease_range_cm'
    | 'shoulder_drop_per_side_cm'
    | 'sleeve_delta_cm'
  >,
  isBestPick: boolean,
  category: GarmentCategory,
  fabricProfile: FabricProfile
): SizeStatusTag {
  const physicalTightLimit = getPhysicalTightChestThresholdCm(
    category,
    fabricProfile
  );
  const [easeMin, easeMax] = verdict.target_ease_range_cm;
  const ease = verdict.effective_chest_ease_cm;

  // 1. Hard tight veto: physically unwearably tight
  const isPhysicallyTooTight =
    ease <= physicalTightLimit ||
    verdict.shoulder_drop_per_side_cm < -1.2 ||
    (category === 'shirt' && verdict.sleeve_delta_cm < -3.5);

  if (isPhysicallyTooTight) {
    return 'Too Tight';
  }

  // 2. Hard oversize veto: excessively oversized / drowning
  const isExcessivelyHuge =
    ease > easeMax + 5.5 ||
    (ease > 25.0 && verdict.shoulder_drop_per_side_cm > 5.8);

  if (isExcessivelyHuge) {
    return 'Too Huge';
  }

  // 3. Best Pick (only when non-vetoed and selected as lowest rawError)
  if (isBestPick) {
    return 'Best Pick';
  }

  // 4. Wearable non-best size: classify strictly from its own ease vs target [easeMin, easeMax]
  if (ease < easeMin) {
    return 'Snug';
  }

  if (ease > easeMax) {
    return 'Loose';
  }

  return 'Alt Look';
}

/**
 * Generates the qualitative hero pill badge (replacing arbitrary % match scores).
 */
export function getQualitativeTierBadge(
  statusTag: SizeStatusTag,
  targetPreference: FitPreference,
  isOutOfRange = false
): string {
  if (isOutOfRange) {
    return 'OUT OF RANGE';
  }
  if (statusTag === 'Best Pick') {
    return `IDEAL ${targetPreference.toUpperCase()} FIT`;
  }
  if (
    statusTag === 'Alt Look' ||
    statusTag === 'Snug' ||
    statusTag === 'Loose'
  ) {
    return 'ALTERNATIVE LOOK';
  }
  return 'HARD PASS';
}

/**
 * Generates the Hero Action Heading and the 2-3 sentence "Honest Stylist" Note
 * displayed directly beneath the Hero Heading.
 */
export function generateStylistVerdictCopy(
  activeVerdict: FitVerdict,
  analysis: GarmentFitAnalysis,
  category: GarmentCategory
): {
  heroActionHeading: string;
  stylistNote: string;
} {
  const selectedSize = activeVerdict.size;
  const recSize = analysis.recommended_size;
  const pref = activeVerdict.target_preference;
  const tag = activeVerdict.size_status_tag;
  const ease = activeVerdict.effective_chest_ease_cm;
  const [easeMin, easeMax] = activeVerdict.target_ease_range_cm;

  // 0. OUT OF RANGE: ZERO sizes in this chart pass hard tight/oversize vetoes
  if (analysis.bestSize === null) {
    const heroActionHeading = 'NO SIZE FITS THIS CHART';
    const closestV = analysis.recommended_verdict;
    const cEase = closestV.effective_chest_ease_cm;
    const [cMin, cMax] = closestV.target_ease_range_cm;

    if (
      cEase < cMin ||
      closestV.shoulder_drop_per_side_cm < -1.2 ||
      (category === 'shirt' && closestV.sleeve_delta_cm < -3.5)
    ) {
      if (
        cEase >= cMin &&
        closestV.shoulder_drop_per_side_cm < -1.2
      ) {
        const shDeficit = Math.max(
          1,
          Math.round(Math.abs(closestV.shoulder_delta_cm))
        );
        return {
          heroActionHeading,
          stylistNote: `Even ${closestV.size} is ${shDeficit} cm too narrow across the shoulders — this brand's size chart does not cover your measurement. Showing ${closestV.size} as Closest (Still Too Tight) so you can inspect the gap on the blueprint.`,
        };
      }
      const chestDeficit =
        cEase < 0
          ? Math.round(Math.abs(cEase))
          : Math.max(1, Math.round(cMin - cEase));
      return {
        heroActionHeading,
        stylistNote: `Even ${closestV.size} is ${chestDeficit} cm too tight at the chest — this brand's size chart does not cover your measurement. Showing ${closestV.size} as Closest (Still Too Tight) so you can inspect the gap on the blueprint.`,
      };
    }

    const chestExcess = Math.max(1, Math.round(cEase - cMax));
    return {
      heroActionHeading,
      stylistNote: `Even ${closestV.size} is ${chestExcess} cm too wide at the chest — this brand's size chart runs too large for your measurement. Showing ${closestV.size} as Closest (Still Too Loose) on the blueprint.`,
    };
  }

  // 1. WHEN VIEWING THE BEST PICK
  if (tag === 'Best Pick') {
    const heroActionHeading = `BUY SIZE ${selectedSize}`;
    const availableSizes = SIZE_ORDER.filter(
      (s) => Boolean(analysis.verdicts_by_size[s])
    );
    const recIdx = availableSizes.indexOf(selectedSize);

    // Pick a smaller neighbor (prefer 1 or 2 steps down) to give concrete comparative reasoning
    const compSmallerSize =
      recIdx >= 2
        ? availableSizes[recIdx - 2]
        : recIdx >= 1
        ? availableSizes[recIdx - 1]
        : null;
    const compLargerSize =
      recIdx < availableSizes.length - 1 ? availableSizes[recIdx + 1] : null;

    if (compSmallerSize) {
      const smallVerdict = analysis.verdicts_by_size[compSmallerSize];
      const smallShoulderOk =
        smallVerdict &&
        smallVerdict.shoulder_drop_per_side_cm >= -0.4 &&
        smallVerdict.shoulder_drop_per_side_cm <= 4.5;

      if (pref === 'oversized') {
        if (smallShoulderOk) {
          return {
            heroActionHeading,
            stylistNote: `Buy ${selectedSize} for the intended oversized silhouette. ${compSmallerSize} will constrain your chest even though its shoulder width sits close to your preference, while ${selectedSize} delivers the balanced boxy drape and proportion you want.`,
          };
        }
        return {
          heroActionHeading,
          stylistNote: `Buy ${selectedSize} for the intended oversized silhouette. Stepping down to ${compSmallerSize} cuts off both your chest room and drop-shoulder drape, whereas ${selectedSize} hits the exact boxy volume and low-hip proportion you want.`,
        };
      }

      if (pref === 'regular') {
        return {
          heroActionHeading,
          stylistNote: `Buy ${selectedSize} for a clean, effortless regular silhouette. ${compSmallerSize} pulls too snug across your chest when you move, while ${selectedSize} gives you natural breathing room and a structured shoulder line.`,
        };
      }

      return {
        heroActionHeading,
        stylistNote: `Buy ${selectedSize} for a sharp, tailored slim profile that follows your frame without pulling. ${compSmallerSize} crosses into restrictive chest tension, while ${selectedSize} keeps the chest and shoulder seams cleanly aligned.`,
      };
    }

    if (compLargerSize) {
      return {
        heroActionHeading,
        stylistNote: `Buy ${selectedSize} for the cleanest ${pref} proportion on your frame. Stepping up to ${compLargerSize} adds unnecessary bulk across the torso and drops the shoulder seams too low.`,
      };
    }

    return {
      heroActionHeading,
      stylistNote: `Buy ${selectedSize} for the intended ${pref} silhouette—it hits the ideal chest ease, shoulder alignment, and hem balance for your build.`,
    };
  }

  // 2. WHEN PHYSICALLY TOO SMALL / TOO TIGHT ('Too Tight' | 'Too Small')
  if (tag === 'Too Tight' || tag === 'Too Small') {
    const heroActionHeading = `SKIP SIZE ${selectedSize}`;

    if (ease <= -1.0 || selectedSize === 'XS') {
      return {
        heroActionHeading,
        stylistNote: `Whoa brother, not a chance. Unless you're going for a painted-on crop top that blocks breathing, leave ${selectedSize} on the rack and go with Size ${recSize}.`,
      };
    }

    if (category === 'shirt' && ease <= 4.5) {
      return {
        heroActionHeading,
        stylistNote: `Those front placket buttons are fighting for their lives. A woven shirt needs real breathing room to drape—Size ${selectedSize} will pull and gap across your chest every time you reach forward.`,
      };
    }

    if (ease <= 1.5 || selectedSize === 'S') {
      return {
        heroActionHeading,
        stylistNote: `Deep breath—actually, don't, because Size ${selectedSize} won't let you. This clings like compression gear and rides straight up your stomach the moment you lift your arms.`,
      };
    }

    return {
      heroActionHeading,
      stylistNote: `Bold optimism, zero circulation. Size ${selectedSize} pinches your upper back and chokes out the chest drape—do your ribs a favor and jump to Size ${recSize}.`,
    };
  }

  // 3. WHEN EXCESSIVELY OVERSIZED / DROWNING ('Too Huge')
  if (tag === 'Too Huge') {
    const heroActionHeading = `SKIP SIZE ${selectedSize}`;

    if (selectedSize === 'XXL' || ease > 27) {
      return {
        heroActionHeading,
        stylistNote: `Easy there—this crosses from 'heavyweight boxy' straight into 'borrowed tent.' The shoulder drop swallows your frame and the hem hangs like a tunic.`,
      };
    }

    return {
      heroActionHeading,
      stylistNote: `There's relaxed streetwear, and then there's wearing a parachute. Size ${selectedSize} drowns your shoulder line in excess fabric—dial it back to Size ${recSize} for intentional volume.`,
    };
  }

  // 4. WHEN VIEWING A WEARABLE ALTERNATIVE SIZE ('Alt Look' | 'Snug' | 'Loose')
  const heroActionHeading = `INSPECTING SIZE ${selectedSize}`;

  // Stepping down from Oversized into a clean Relaxed / Regular chest room (+8.5 to +15 cm)
  if (pref === 'oversized' && ease < easeMin && ease >= 8.5) {
    return {
      heroActionHeading,
      stylistNote: `Size ${selectedSize} trades full streetwear drop-shoulder volume for a cleaner, structured relaxed fit—great if you want a sharper profile or plan to layer under a jacket. Step up to Size ${recSize} if you want the full boxy drape.`,
    };
  }

  // Stepping down into a close athletic / snug silhouette
  if (tag === 'Snug' || ease < easeMin) {
    return {
      heroActionHeading,
      stylistNote: `Size ${selectedSize} shifts into a close athletic fit across your chest—works if you want a defined frame, skip if you want airflow. For your target ${pref} silhouette, Size ${recSize} remains the #1 pick.`,
    };
  }

  // Stepping up above target range into a looser, streetwear-leaning drape
  if (tag === 'Loose' || ease > easeMax) {
    return {
      heroActionHeading,
      stylistNote: `Size ${selectedSize} dials up the volume into an extra-roomy, laid-back drape with a deeper shoulder drop—solid if you want an intentionally loose streetwear look, while Size ${recSize} keeps the cleaner ${pref} proportion.`,
    };
  }

  return {
    heroActionHeading,
    stylistNote: `Size ${selectedSize} offers a wearable alternative silhouette with a slightly different chest-to-shoulder balance, though Size ${recSize} hits your target ${pref} fit most accurately.`,
  };
}
