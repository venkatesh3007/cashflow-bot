import { getDatabase, closeDatabase } from '../database/connection';

async function setupDatabase() {
  console.log('🗄️ Setting up CashFlow Chat database...');
  
  try {
    // Initialize database with schema
    const db = getDatabase();
    
    console.log('✅ Database schema initialized successfully');
    console.log('📊 Checking tables...');
    
    // Check that all tables were created
    const tables = db.prepare(`
      SELECT name FROM sqlite_master 
      WHERE type='table' AND name NOT LIKE 'sqlite_%'
      ORDER BY name
    `).all();
    
    console.log('📋 Created tables:');
    tables.forEach((table: any) => {
      console.log(`   - ${table.name}`);
    });
    
    // Check indexes
    const indexes = db.prepare(`
      SELECT name FROM sqlite_master 
      WHERE type='index' AND name NOT LIKE 'sqlite_%'
      ORDER BY name
    `).all();
    
    console.log('📋 Created indexes:');
    indexes.forEach((index: any) => {
      console.log(`   - ${index.name}`);
    });
    
    console.log('✅ Database setup completed successfully!');
    
  } catch (error) {
    console.error('❌ Database setup failed:', error);
    process.exit(1);
  } finally {
    closeDatabase();
  }
}

// Run if called directly
if (require.main === module) {
  setupDatabase();
}