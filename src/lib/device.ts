/**
 * Phones, tablets and low-power machines get the light 2D background
 * instead of the WebGL one.
 */
export function prefersLightBackground(): boolean {
  if (typeof window === "undefined") return true;
  const touch =
    window.matchMedia("(hover: none) and (pointer: coarse)").matches ||
    window.innerWidth < 768;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const lowPower =
    (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
  return touch || lowPower;
}
