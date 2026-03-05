import dotenv from 'dotenv';
import { CashFlowBot } from './bot';
import { getDatabase, closeDatabase } from './database/connection';

// Load environment variables
dotenv.config();

async function main() {
  try {
    // Validate environment variables
    if (!process.env.CASHFLOW_BOT_TOKEN) {
      console.error('❌ CASHFLOW_BOT_TOKEN environment variable is required');
      process.exit(1);
    }

    if (!process.env.ANTHROPIC_API_KEY) {
      console.error('❌ ANTHROPIC_API_KEY environment variable is required');
      process.exit(1);
    }

    // Initialize database
    console.log('🗄️ Initializing database...');
    const db = getDatabase();
    console.log('✅ Database initialized successfully');

    // Create bot instance
    console.log('🤖 Creating bot instance...');
    const bot = new CashFlowBot(process.env.CASHFLOW_BOT_TOKEN);

    // Graceful shutdown handlers
    const shutdown = async () => {
      console.log('🛑 Shutting down gracefully...');
      bot.stop();
      closeDatabase();
      process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);

    // Start bot (awaits to keep process alive)
    console.log('🚀 Starting CashFlow Chat bot...');
    await bot.start();
    console.log('✅ CashFlow Chat is running!');

  } catch (error) {
    console.error('❌ Failed to start CashFlow Chat:', error);
    process.exit(1);
  }
}

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

// Start the application
main().catch(console.error);