import Database from 'better-sqlite3';
import { readFileSync } from 'fs';
import { join } from 'path';

let db: any | null = null;

export function getDatabase(): any {
  if (!db) {
    // Create data directory if it doesn't exist
    const dbPath = join(process.cwd(), 'data', 'cashflow.db');
    
    // Initialize database
    db = new Database(dbPath);
    
    // Enable WAL mode for better performance
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    
    // Initialize schema
    initializeSchema();
    
    console.log(`Database initialized at: ${dbPath}`);
  }
  
  return db;
}

function initializeSchema(): void {
  if (!db) {
    throw new Error('Database not initialized');
  }
  
  try {
    const schemaPath = join(__dirname, 'schema.sql');
    const schema = readFileSync(schemaPath, 'utf8');
    
    // Execute schema
    db.exec(schema);
    
    console.log('Database schema initialized successfully');
  } catch (error) {
    console.error('Failed to initialize database schema:', error);
    throw error;
  }
}

export function closeDatabase(): void {
  if (db) {
    db.close();
    db = null;
    console.log('Database connection closed');
  }
}

// Graceful shutdown
process.on('SIGINT', closeDatabase);
process.on('SIGTERM', closeDatabase);
process.on('exit', closeDatabase);