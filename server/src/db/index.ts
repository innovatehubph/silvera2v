import { drizzle } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import path from 'path';
import * as schema from './schema';

const DB_PATH = path.join(__dirname, '../../data/silverav2.db');

// Create database connection
const sqliteClient = new Database(DB_PATH);

// Enable WAL mode for better concurrency
sqliteClient.pragma('journal_mode = WAL');

// Create Drizzle ORM instance
export const db: BetterSQLite3Database<typeof schema> = drizzle(sqliteClient, { schema });

// Export as any to avoid type issues
export const sqlite: any = sqliteClient;

console.log('✅ SQLite database connected at:', DB_PATH);
