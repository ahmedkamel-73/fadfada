// توقيت القاهرة: ميعاد انتهاء بوستات لمة السهرانين (٨ الصبح بتوقيت القاهرة).

const PARTS = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Africa/Cairo',
  hour12: false,
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
});

function cairoParts(ms) {
  const out = {};
  for (const part of PARTS.formatToParts(new Date(ms))) out[part.type] = part.value;
  return {
    year: Number(out.year),
    month: Number(out.month),
    day: Number(out.day),
    hour: Number(out.hour) % 24,
    minute: Number(out.minute),
    second: Number(out.second),
  };
}

// الفرق بين ساعة القاهرة وUTC في اللحظة دي (مصر بتحوّل التوقيت صيفاً).
function cairoOffset(ms) {
  const p = cairoParts(ms);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(ms / 1000) * 1000;
}

// أول ٨ الصبح بتوقيت القاهرة بعد اللحظة دي.
export function nextCairoMorning(ms = Date.now()) {
  const p = cairoParts(ms);
  const offset = cairoOffset(ms);
  let target = Date.UTC(p.year, p.month - 1, p.day, 8, 0, 0) - offset;
  if (target <= ms) target += 24 * 60 * 60 * 1000;
  return target;
}
