import { fail, json, preflight } from '../_lib/http.js';
import { currentQuestion } from '../_lib/questions.js';

export async function onRequest({ request, env }) {
  const early = preflight(request);
  if (early) return early;
  if (request.method !== 'GET') return fail('method', 405);
  const question = await currentQuestion(env);
  return json({ question });
}
