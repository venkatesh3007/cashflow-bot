import { Bot, Context, session } from 'grammy';
import { parseMessage } from './services/llm-parser';
import { UserService, BookService, TransactionService, RecurringService, OutstandingService } from './services/database';
import { ReportService } from './services/reports';
import { format, addMonths, addWeeks, addDays } from 'date-fns';

// Session data interface
interface SessionData {
  userId?: number;
  activeBookId?: number;
}

// Context with session
type BotContext = Context & {
  session: SessionData;
};

export class CashFlowBot {
  private bot: Bot<BotContext>;
  private userService = new UserService();
  private bookService = new BookService();
  private transactionService = new TransactionService();
  private recurringService = new RecurringService();
  private outstandingService = new OutstandingService();
  private reportService = new ReportService();

  constructor(token: string) {
    this.bot = new Bot<BotContext>(token);
    this.setupSession();
    this.setupMiddleware();
    this.setupCommands();
    this.setupMessageHandlers();
  }

  private setupSession() {
    this.bot.use(session({
      initial: (): SessionData => ({}),
    }));
  }

  private setupMiddleware() {
    // Ensure user exists and load session data
    this.bot.use(async (ctx, next) => {
      if (!ctx.from) {
        return;
      }

      const telegramId = ctx.from.id.toString();
      
      // Find or create user
      let user = this.userService.findByTelegramId(telegramId);
      if (!user) {
        const name = ctx.from.first_name || ctx.from.username || 'User';
        user = this.userService.create(telegramId, name);
        await ctx.reply(`👋 Welcome to CashFlow Chat, ${name}! 

I'm your personal accounting assistant. I can help you:
💰 Track income and expenses
📊 Generate financial reports  
📈 Project future cash flow
💳 Manage outstanding amounts

Just type naturally like "Paid rent 25000" or "Got salary 1L" and I'll understand!

Use /help to see all commands.`);
      }

      // Store user info in session
      ctx.session.userId = user.id;
      ctx.session.activeBookId = user.active_book_id || undefined;

      await next();
    });
  }

  private setupCommands() {
    // Help command
    this.bot.command('help', async (ctx) => {
      await ctx.reply(`🤖 **CashFlow Chat Commands**

**Basic Usage:**
Just type naturally! Examples:
• "Paid rent 25000"
• "Got salary 1L from TechCorp" 
• "Monthly rent 25K"
• "John owes me 5000"
• "Show summary"

**Commands:**
/books - List all books and switch between them
/newbook <name> - Create a new book (e.g., /newbook Company)
/summary - Monthly financial summary
/projection - 3-month cash flow projection  
/outstanding - List pending receivables/payables
/help - Show this help message

**Number Formats:**
• 1K = 1,000
• 1L = 1,00,000 (1 Lakh)
• 1Cr = 1,00,00,000 (1 Crore)

I understand Indian accounting terms and formats! 🇮🇳`, {
        parse_mode: 'Markdown'
      });
    });

    // Books command
    this.bot.command('books', async (ctx) => {
      if (!ctx.session.userId) {
        await ctx.reply('❌ User session not found. Please restart the chat.');
        return;
      }

      const books = this.bookService.findByUserId(ctx.session.userId);
      
      if (books.length === 0) {
        await ctx.reply('📚 No books found. Creating a default "Personal" book...');
        const defaultBook = this.bookService.create(ctx.session.userId, 'Personal');
        this.userService.updateActiveBook(ctx.session.userId, defaultBook.id);
        ctx.session.activeBookId = defaultBook.id;
        return;
      }

      let message = '📚 **Your Books:**\n\n';
      books.forEach(book => {
        const isActive = book.id === ctx.session.activeBookId;
        const indicator = isActive ? '👉' : '📖';
        message += `${indicator} **${book.name}** (${book.currency})\n`;
      });

      message += '\nTo switch books, type: "Switch to [book name]"';
      message += '\nTo create a new book: /newbook <name>';

      await ctx.reply(message, { parse_mode: 'Markdown' });
    });

    // New book command
    this.bot.command('newbook', async (ctx) => {
      if (!ctx.session.userId) {
        await ctx.reply('❌ User session not found. Please restart the chat.');
        return;
      }

      const bookName = ctx.match?.trim();
      if (!bookName) {
        await ctx.reply('❌ Please provide a book name. Example: /newbook Company');
        return;
      }

      // Check if book already exists
      const existingBook = this.bookService.findByUserIdAndName(ctx.session.userId, bookName);
      if (existingBook) {
        await ctx.reply(`❌ Book "${bookName}" already exists.`);
        return;
      }

      const newBook = this.bookService.create(ctx.session.userId, bookName);
      await ctx.reply(`✅ Created new book: **${bookName}**\n\nTo switch to this book, type: "Switch to ${bookName}"`, {
        parse_mode: 'Markdown'
      });
    });

    // Summary command
    this.bot.command('summary', async (ctx) => {
      if (!ctx.session.activeBookId) {
        await ctx.reply('❌ No active book found. Use /books to select a book.');
        return;
      }

      try {
        const summary = await this.reportService.generateMonthlySummary(ctx.session.activeBookId);
        const formattedSummary = this.reportService.formatMonthlySummaryForTelegram(summary);
        await ctx.reply(formattedSummary, { parse_mode: 'Markdown' });
      } catch (error) {
        console.error('Error generating summary:', error);
        await ctx.reply('❌ Failed to generate summary. Please try again.');
      }
    });

    // Projection command
    this.bot.command('projection', async (ctx) => {
      if (!ctx.session.activeBookId) {
        await ctx.reply('❌ No active book found. Use /books to select a book.');
        return;
      }

      try {
        const projections = await this.reportService.generateProjection(ctx.session.activeBookId, 3);
        const formattedProjection = this.reportService.formatProjectionForTelegram(projections);
        await ctx.reply(formattedProjection, { parse_mode: 'Markdown' });
      } catch (error) {
        console.error('Error generating projection:', error);
        await ctx.reply('❌ Failed to generate projection. Please try again.');
      }
    });

    // Outstanding command
    this.bot.command('outstanding', async (ctx) => {
      if (!ctx.session.activeBookId) {
        await ctx.reply('❌ No active book found. Use /books to select a book.');
        return;
      }

      try {
        const report = await this.reportService.generateOutstandingReport(ctx.session.activeBookId);
        const formattedReport = this.reportService.formatOutstandingReportForTelegram(report);
        await ctx.reply(formattedReport, { parse_mode: 'Markdown' });
      } catch (error) {
        console.error('Error generating outstanding report:', error);
        await ctx.reply('❌ Failed to generate outstanding report. Please try again.');
      }
    });
  }

  private setupMessageHandlers() {
    // Handle all text messages
    this.bot.on('message:text', async (ctx) => {
      if (!ctx.session.activeBookId || !ctx.session.userId) {
        await ctx.reply('❌ No active book found. Use /books to select a book.');
        return;
      }

      const messageText = ctx.message.text;
      
      // Skip if message starts with / (command)
      if (messageText.startsWith('/')) {
        return;
      }

      try {
        // Parse message with LLM
        await ctx.replyWithChatAction('typing');
        const parsed = await parseMessage(messageText);

        // Handle different intents
        switch (parsed.intent) {
          case 'record_transaction':
            await this.handleRecordTransaction(ctx, parsed);
            break;

          case 'record_recurring':
            await this.handleRecordRecurring(ctx, parsed);
            break;

          case 'record_outstanding':
            await this.handleRecordOutstanding(ctx, parsed);
            break;

          case 'settle_outstanding':
            await this.handleSettleOutstanding(ctx, parsed);
            break;

          case 'switch_book':
            await this.handleSwitchBook(ctx, parsed);
            break;

          case 'summary':
            await this.handleSummaryRequest(ctx, parsed);
            break;

          case 'projection':
            await this.handleProjectionRequest(ctx, parsed);
            break;

          case 'list_outstanding':
            await this.handleListOutstanding(ctx, parsed);
            break;

          case 'unknown':
          default:
            await ctx.reply(`🤔 I didn't understand that. Try:

💡 **Examples:**
• "Paid rent 25000"
• "Got salary 1L"  
• "Monthly electricity 3000"
• "John owes me 5000"
• "Show summary"

Type /help for more examples!`);
            break;
        }

      } catch (error) {
        console.error('Error processing message:', error);
        await ctx.reply('❌ Sorry, I had trouble processing that. Please try again or type /help for examples.');
      }
    });
  }

  private async handleRecordTransaction(ctx: BotContext, parsed: any) {
    try {
      const transaction = this.transactionService.create({
        book_id: ctx.session.activeBookId!,
        type: parsed.type,
        category: parsed.category || 'variable',
        amount: parsed.amount,
        currency: parsed.currency || 'INR',
        description: parsed.description,
        counterparty: parsed.counterparty,
        date: parsed.date || format(new Date(), 'yyyy-MM-dd')
      });

      const emoji = parsed.type === 'income' ? '💰' : '💳';
      const formattedAmount = this.reportService.formatCurrency(transaction.amount, transaction.currency);
      
      await ctx.reply(`${emoji} **Transaction Recorded**

**Type:** ${parsed.type === 'income' ? 'Income' : 'Expense'} (${transaction.category})
**Amount:** ${formattedAmount}
${transaction.description ? `**Description:** ${transaction.description}\n` : ''}${transaction.counterparty ? `**Counterparty:** ${transaction.counterparty}\n` : ''}**Date:** ${transaction.date}

✅ Recorded successfully!`, { parse_mode: 'Markdown' });

    } catch (error) {
      console.error('Error recording transaction:', error);
      await ctx.reply('❌ Failed to record transaction. Please try again.');
    }
  }

  private async handleRecordRecurring(ctx: BotContext, parsed: any) {
    try {
      // Calculate next due date based on frequency
      const now = new Date();
      let nextDue: Date;
      
      switch (parsed.frequency) {
        case 'weekly':
          nextDue = addWeeks(now, 1);
          break;
        case 'quarterly':
          nextDue = addMonths(now, 3);
          break;
        case 'yearly':
          nextDue = addMonths(now, 12);
          break;
        case 'monthly':
        default:
          nextDue = addMonths(now, 1);
          break;
      }

      const recurring = this.recurringService.create({
        book_id: ctx.session.activeBookId!,
        type: parsed.type,
        category: parsed.category || 'fixed',
        amount: parsed.amount,
        currency: parsed.currency || 'INR',
        description: parsed.description,
        counterparty: parsed.counterparty,
        frequency: parsed.frequency,
        next_due: format(nextDue, 'yyyy-MM-dd'),
        active: true
      });

      const emoji = parsed.type === 'income' ? '🔄💰' : '🔄💳';
      const formattedAmount = this.reportService.formatCurrency(recurring.amount, recurring.currency);
      
      await ctx.reply(`${emoji} **Recurring Transaction Set**

**Type:** ${parsed.type === 'income' ? 'Income' : 'Expense'} (${recurring.category})
**Amount:** ${formattedAmount}
**Frequency:** ${recurring.frequency}
**Next Due:** ${recurring.next_due}
${recurring.description ? `**Description:** ${recurring.description}\n` : ''}${recurring.counterparty ? `**Counterparty:** ${recurring.counterparty}\n` : ''}
✅ Recurring transaction configured!`, { parse_mode: 'Markdown' });

    } catch (error) {
      console.error('Error recording recurring transaction:', error);
      await ctx.reply('❌ Failed to set recurring transaction. Please try again.');
    }
  }

  private async handleRecordOutstanding(ctx: BotContext, parsed: any) {
    try {
      const outstanding = this.outstandingService.create({
        book_id: ctx.session.activeBookId!,
        type: parsed.type,
        amount: parsed.amount,
        currency: parsed.currency || 'INR',
        counterparty: parsed.counterparty,
        description: parsed.description,
        due_date: parsed.due_date,
        status: 'pending',
        settled_amount: 0
      });

      const emoji = parsed.type === 'receivable' ? '📥💰' : '📤💳';
      const typeText = parsed.type === 'receivable' ? 'Receivable' : 'Payable';
      const formattedAmount = this.reportService.formatCurrency(outstanding.amount, outstanding.currency);
      
      await ctx.reply(`${emoji} **${typeText} Recorded**

**Amount:** ${formattedAmount}
**Counterparty:** ${outstanding.counterparty}
${outstanding.description ? `**Description:** ${outstanding.description}\n` : ''}${outstanding.due_date ? `**Due Date:** ${outstanding.due_date}\n` : ''}
✅ Outstanding amount recorded!`, { parse_mode: 'Markdown' });

    } catch (error) {
      console.error('Error recording outstanding:', error);
      await ctx.reply('❌ Failed to record outstanding amount. Please try again.');
    }
  }

  private async handleSettleOutstanding(ctx: BotContext, parsed: any) {
    try {
      if (parsed.counterparty) {
        // Find outstanding amounts for this counterparty
        const outstanding = this.outstandingService.findByCounterparty(
          ctx.session.activeBookId!,
          parsed.counterparty
        );

        if (outstanding.length === 0) {
          await ctx.reply(`❌ No outstanding amounts found for ${parsed.counterparty}.`);
          return;
        }

        // Settle the first pending item (or partially if amount specified)
        const item = outstanding[0];
        const settleAmount = parsed.amount || (item.amount - item.settled_amount);
        
        const success = this.outstandingService.settle(item.id, settleAmount);
        
        if (success) {
          const formattedAmount = this.reportService.formatCurrency(settleAmount, item.currency);
          await ctx.reply(`✅ **Settlement Recorded**

**Counterparty:** ${item.counterparty}
**Settled Amount:** ${formattedAmount}
**Type:** ${item.type === 'receivable' ? 'Received' : 'Paid'}

Outstanding amount updated!`, { parse_mode: 'Markdown' });
        } else {
          await ctx.reply('❌ Failed to settle outstanding amount.');
        }
      } else {
        await ctx.reply('❌ Please specify the counterparty name for settlement.');
      }

    } catch (error) {
      console.error('Error settling outstanding:', error);
      await ctx.reply('❌ Failed to settle outstanding amount. Please try again.');
    }
  }

  private async handleSwitchBook(ctx: BotContext, parsed: any) {
    try {
      const book = this.bookService.findByUserIdAndName(ctx.session.userId!, parsed.book_name);
      
      if (!book) {
        await ctx.reply(`❌ Book "${parsed.book_name}" not found. Use /books to see available books or /newbook to create a new one.`);
        return;
      }

      this.userService.updateActiveBook(ctx.session.userId!, book.id);
      ctx.session.activeBookId = book.id;

      await ctx.reply(`📚 **Switched to book: ${book.name}**

Currency: ${book.currency}
All future transactions will be recorded in this book.

✅ Book switched successfully!`, { parse_mode: 'Markdown' });

    } catch (error) {
      console.error('Error switching book:', error);
      await ctx.reply('❌ Failed to switch book. Please try again.');
    }
  }

  private async handleSummaryRequest(ctx: BotContext, parsed: any) {
    try {
      const summary = await this.reportService.generateMonthlySummary(
        ctx.session.activeBookId!,
        parsed.year,
        parsed.month
      );
      const formattedSummary = this.reportService.formatMonthlySummaryForTelegram(summary);
      await ctx.reply(formattedSummary, { parse_mode: 'Markdown' });
    } catch (error) {
      console.error('Error generating summary:', error);
      await ctx.reply('❌ Failed to generate summary. Please try again.');
    }
  }

  private async handleProjectionRequest(ctx: BotContext, parsed: any) {
    try {
      const projections = await this.reportService.generateProjection(
        ctx.session.activeBookId!,
        parsed.months || 3
      );
      const formattedProjection = this.reportService.formatProjectionForTelegram(projections);
      await ctx.reply(formattedProjection, { parse_mode: 'Markdown' });
    } catch (error) {
      console.error('Error generating projection:', error);
      await ctx.reply('❌ Failed to generate projection. Please try again.');
    }
  }

  private async handleListOutstanding(ctx: BotContext, parsed: any) {
    try {
      const report = await this.reportService.generateOutstandingReport(ctx.session.activeBookId!);
      const formattedReport = this.reportService.formatOutstandingReportForTelegram(report);
      await ctx.reply(formattedReport, { parse_mode: 'Markdown' });
    } catch (error) {
      console.error('Error generating outstanding report:', error);
      await ctx.reply('❌ Failed to generate outstanding report. Please try again.');
    }
  }

  async start() {
    console.log('🤖 CashFlow Chat bot starting...');
    console.log('✅ CashFlow Chat bot is running!');
    await this.bot.start();
  }

  stop() {
    console.log('⏹️ Stopping CashFlow Chat bot...');
    this.bot.stop();
  }
}