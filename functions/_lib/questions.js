import { nineWindow, nightIndex } from './time.js';

// سؤال الليلة: بيتختار من القائمة بالترتيب، وبيتغير كل ليلة ٩ مساءً بتوقيت القاهرة.
export async function currentQuestion(env) {
  let rows = [];
  try {
    const result = await env.DB.prepare(
      'SELECT id, text FROM questions ORDER BY position, created_at',
    ).all();
    rows = result.results || [];
  } catch {
    rows = [];
  }
  if (!rows.length) return null;
  const index = ((nightIndex() % rows.length) + rows.length) % rows.length;
  const row = rows[index];
  const { startsAt, endsAt } = nineWindow();
  return { id: row.id, text: row.text, startsAt, endsAt };
}
