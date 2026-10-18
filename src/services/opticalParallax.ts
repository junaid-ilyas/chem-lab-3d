/**
 * Optical Parallax Simulation Service for Analytical Burette Viewfinders
 * 
 * In physical analytical chemistry, Class A burettes have graduation rings
 * etched onto the glass tube. When viewed at true normal eye level (0.0°),
 * the front line and rear line coincide with the bottom of the concave meniscus.
 * 
 * If viewed from above (θ > 0°), the rear graduation line shifts downward relative
 * to the front line, projecting the meniscus bottom against a lower tick mark,
 * yielding an apparent volume reading that is artificially low (V_apparent < V_true).
 * 
 * If viewed from below (θ < 0°), the rear line shifts upward, projecting the meniscus
 * against a higher tick mark, yielding an apparent reading that is too high (V_apparent > V_true).
 */

export interface ParallaxCalculation {
  viewingAngleDeg: number;       // Angle in degrees [-5.0, +5.0]
  isAligned: boolean;             // True if within ±0.35° tolerance
  rearTickShiftPx: number;        // Pixel vertical displacement of rear graduation marks
  meniscusYShiftPx: number;       // Pixel vertical displacement of meniscus tangent
  apparentVolumeErrorMl: number;  // Systematic error in mL (e.g. -0.06 mL)
  apparentReadingMl: number;      // True reading + error
  alignmentStatus: 'aligned' | 'gazing_down' | 'gazing_up';
  statusLabel: string;
  educationalTip: string;
}

// 1 mL = 56px in the 10X magnification chamber
export const PIXELS_PER_ML = 56;

// Internal bore diameter approximation scaled to zoom view
export const APPARENT_ERROR_COEFFICIENT = 0.024; // ~0.024 mL error per degree of viewing tilt
export const REAR_TICK_SHIFT_FACTOR = 3.2;      // Pixels of rear line vertical divergence per degree

/**
 * Calculates optical parallax displacement, apparent reading, and alignment status
 */
export function calculateParallax(
  trueDispensedVolume: number,
  viewingAngleDeg: number
): ParallaxCalculation {
  // Clamp angle to safe physical boundaries [-5.0, +5.0] degrees
  const angle = Math.max(-5.0, Math.min(5.0, viewingAngleDeg));
  const isAligned = Math.abs(angle) <= 0.35;

  // In an analytical burette, reading starts at 0.00 mL at the top and goes to 50.00 mL at bottom.
  // When looking DOWNWARD (angle > 0), the line of sight projects downward through the tube:
  // The bottom of the meniscus appears aligned with graduation marks HIGHER up the tube physically,
  // which corresponds to a LOWER volume number (e.g. 24.88 mL instead of 25.00 mL).
  // Thus: apparentVolumeErrorMl = -angle * APPARENT_ERROR_COEFFICIENT
  const apparentVolumeErrorMl = Math.round((-angle * APPARENT_ERROR_COEFFICIENT) * 100) / 100;
  const apparentReadingMl = Math.max(0, Math.min(50, trueDispensedVolume + apparentVolumeErrorMl));

  // Displacement of rear graduation marks on the opposite cylinder wall
  // Moving eye up (angle > 0) causes the rear wall marks to appear lower relative to front wall marks
  const rearTickShiftPx = angle * REAR_TICK_SHIFT_FACTOR;

  // Minor visual shift of the apparent meniscus center
  const meniscusYShiftPx = -angle * 1.5;

  let alignmentStatus: 'aligned' | 'gazing_down' | 'gazing_up' = 'aligned';
  let statusLabel = 'Eye Level Aligned (0.0°)';
  let educationalTip = 'Front and rear graduation lines coincide. No parallax error.';

  if (angle > 0.35) {
    alignmentStatus = 'gazing_down';
    statusLabel = `Gazing Downward (+${angle.toFixed(1)}°)`;
    educationalTip = `Parallax Error: Reading appears ${Math.abs(apparentVolumeErrorMl).toFixed(2)} mL too low! Lower your eye level.`;
  } else if (angle < -0.35) {
    alignmentStatus = 'gazing_up';
    statusLabel = `Gazing Upward (${angle.toFixed(1)}°)`;
    educationalTip = `Parallax Error: Reading appears +${Math.abs(apparentVolumeErrorMl).toFixed(2)} mL too high! Raise your eye level.`;
  }

  return {
    viewingAngleDeg: angle,
    isAligned,
    rearTickShiftPx,
    meniscusYShiftPx,
    apparentVolumeErrorMl,
    apparentReadingMl,
    alignmentStatus,
    statusLabel,
    educationalTip,
  };
}
