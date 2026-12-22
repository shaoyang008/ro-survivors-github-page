const colors = {
  neutral: 0xffffff,
  fire: 0xff8957,
  water: 0x78d8ff,
  wind: 0x8fe88b,
  earth: 0xeac472,
  poison: 0xb65aeb,
  holy: 0xfff2b0,
  shadow: 0x3500ae,
  ghost: 0xffc0e9,
  undead: 0xb7bfa3
};

function tint(color, favorable) {
  const red = color >> 16 & 255, green = color >> 8 & 255, blue = color & 255;
  const lightness = (Math.max(red, green, blue) + Math.min(red, green, blue)) / 2;
  const channel = value => Math.round(favorable
    ? value * 0.7 + 255 * 0.3
    : (lightness + (value - lightness) * 0.75) * 0.65);
  return channel(red) << 16 | channel(green) << 8 | channel(blue);
}

const styles = Object.fromEntries(Object.entries(colors).map(([element, color]) => [
  element,
  Object.freeze([
    Object.freeze({ color: tint(color, false), scale: 0.75 }),
    Object.freeze({ color, scale: 1 }),
    Object.freeze({ color: tint(color, true), scale: 1.25 })
  ])
]));

export function elementalDamageNumberStyle(element, multiplier) {
  const variants = Object.hasOwn(styles, element) ? styles[element] : undefined;
  return variants?.[multiplier > 1 ? 2 : multiplier < 1 ? 0 : 1] ?? null;
}

export function infusedDamageNumberElement(mask, elements, target, multiplier, elementMultiplier) {
  for (let index = 0; index < elements.length; index++) {
    if ((mask & 1 << index) && elementMultiplier(elements[index], target) === multiplier) return elements[index];
  }
  return "neutral";
}
