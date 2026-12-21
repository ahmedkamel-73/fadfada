// ردود JSON موحّدة. مفيش CORS مفتوح: التطبيق بيتكلم مع نفس الدومين.
const HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}

export function fail(message, status = 400) {
  return json({ error: message }, status);
}

export function preflight(request) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204 });
  return null;
}

export async function body(request) {
  try {
    const data = await request.json();
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

export function cleanText(value, max) {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
}

export const PHONES = /^01[0125][0-9]{8}$/;
export const EMOJIS = ['✨', '🌙', '☕', '🌿', '🔥', '💜', '🌌', '🛡️'];
