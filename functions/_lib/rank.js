// النقط مكانة، مش فلوس. مفيش أي تحويل لأي حاجة مالية.
const RANKS = [
  { min: 10000, title: 'أسطورة الساحة', badge: '👑' },
  { min: 2000, title: 'عمدة الساحة', badge: '🛡️' },
  { min: 500, title: 'حكيم الساحة', badge: '🌿' },
  { min: 100, title: 'فضفضي', badge: '💜' },
  { min: 0, title: 'سهران جديد', badge: '🌙' },
];

export function rankFor(points) {
  const value = Number(points) || 0;
  return RANKS.find((rank) => value >= rank.min);
}

// صلاحية: بوستات الليل من أصحاب المكانة العالية بتفضل ظاهرة بعد الفجر.
export function keepsNightPost(points) {
  return (Number(points) || 0) >= 500;
}

// تمييز في الساحة.
export function isHighlighted(points) {
  return (Number(points) || 0) >= 2000;
}
