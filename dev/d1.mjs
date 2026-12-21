// D1 صغير فوق sqlite المدمج في Node 22، عشان نشغل المشروع محلياً من غير أي تثبيت.
import { DatabaseSync } from 'node:sqlite';

export function createD1(file) {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL;');

  function prepare(sql) {
    const statement = db.prepare(sql);
    let params = [];
    const api = {
      bind(...args) {
        params = args.map((value) => (value === undefined ? null : value));
        return api;
      },
      async first() {
        const row = statement.get(...params);
        return row === undefined ? null : row;
      },
      async all() {
        return { results: statement.all(...params) };
      },
      async run() {
        const info = statement.run(...params);
        return { success: true, meta: info };
      },
    };
    return api;
  }

  return {
    prepare,
    exec(sql) { db.exec(sql); },
    async batch(list) { return Promise.all(list.map((item) => item.run())); },
  };
}
