/// <reference types="node" />
import { DatabaseSync } from 'node:sqlite';

import type { Db, SqlParam } from '../types';

/**
 * Test-only adapter: real SQLite (Node's built-in node:sqlite) behind the
 * same `Db` interface the app uses with expo-sqlite. No extra dependency.
 */
export function createTestDb(): Db & { close: () => void } {
  const raw = new DatabaseSync(':memory:');
  return {
    execAsync: async (source) => {
      raw.exec(source);
    },
    runAsync: async (source, params: SqlParam[]) => {
      const r = raw.prepare(source).run(...params);
      return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
    getFirstAsync: async <T,>(source: string, params: SqlParam[]) =>
      (raw.prepare(source).get(...params) as T | undefined) ?? null,
    getAllAsync: async <T,>(source: string, params: SqlParam[]) => raw.prepare(source).all(...params) as T[],
    withTransactionAsync: async (task) => {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
    close: () => raw.close(),
  };
}
