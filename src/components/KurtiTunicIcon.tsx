import React from 'react';

interface KurtiTunicIconProps {
  className?: string;
  strokeWidth?: number;
  withMeasurementTicks?: boolean;
  fillTint?: string;
}

/**
 * Exact Geometric Tailored Kurti / Tunic SVG (24x24 coordinate space):
 * - Mandarin V-neckline: M9 3.5 L12 6.5 L15 3.5
 * - Outer silhouette with 3/4 angled sleeves, gentle waist contour & straight lower hem:
 *   M9 3.5 L6.5 4.5 L3.5 9.5 L6 11 L7.5 8.5 L7.2 13 L6.5 20.5 L17.5 20.5 L16.8 13 L16.5 8.5 L18 11 L20.5 9.5 L17.5 4.5 L15 3.5
 * - Front placket line: M12 6.5 L12 9.5
 * - Clean side-slit tailor marks: M6.8 16.5 L7.8 16.5 and M16.2 16.5 L17.2 16.5
 */
export const KurtiTunicIcon: React.FC<KurtiTunicIconProps> = ({
  className = 'w-6 h-6',
  strokeWidth = 1.5,
  withMeasurementTicks = false,
  fillTint = 'none',
}) => {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Outer tailored kurti silhouette */}
      <path
        d="M9 3.5 L6.5 4.5 L3.5 9.5 L6 11 L7.5 8.5 L7.2 13 L6.5 20.5 L17.5 20.5 L16.8 13 L16.5 8.5 L18 11 L20.5 9.5 L17.5 4.5 L15 3.5"
        fill={fillTint}
      />
      {/* Mandarin V-neckline */}
      <path d="M9 3.5 L12 6.5 L15 3.5" />
      {/* Subtle front placket line */}
      <path d="M12 6.5 L12 9.5" />
      {/* Clean side-slit tailor marks */}
      <path d="M6.8 16.5 L7.8 16.5" />
      <path d="M16.2 16.5 L17.2 16.5" />

      {/* Optional dashed Bust / Waist / Hip measurement ticks for the Navy Passport Cover emblem */}
      {withMeasurementTicks && (
        <g strokeWidth={0.95} strokeDasharray="1.4 1.1" strokeOpacity={0.85}>
          {/* Bust line */}
          <line x1="7.5" y1="9.8" x2="16.5" y2="9.8" />
          {/* Waist line */}
          <line x1="7.3" y1="13.0" x2="16.7" y2="13.0" />
          {/* Hip line */}
          <line x1="6.9" y1="16.5" x2="17.1" y2="16.5" />
        </g>
      )}
    </svg>
  );
};
