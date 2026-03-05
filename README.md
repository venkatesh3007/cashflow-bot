# CashFlow Chat 💰

A chat-based personal and business accounting tool with Telegram bot integration. Track income, expenses, outstanding amounts, and generate financial reports using natural language.

## Features 🚀

- **Natural Language Processing**: Just type "Paid rent 25000" or "Got salary 1L"
- **Multi-Book Support**: Separate personal and business accounts
- **Recurring Transactions**: Set up monthly rent, salary, etc.
- **Outstanding Management**: Track receivables and payables
- **Financial Reports**: Monthly summaries, projections, aging reports
- **Indian Number Formats**: Supports 1K, 1L (lakh), 1Cr (crore)
- **Telegram Integration**: Chat-based interface with rich formatting

## Tech Stack 🛠️

- **Runtime**: Node.js + TypeScript
- **Database**: SQLite with better-sqlite3
- **Bot Framework**: grammY
- **LLM**: Anthropic Claude API for natural language parsing
- **Date Handling**: date-fns

## Quick Start 🏃‍♂️

### 1. Clone and Install

```bash
cd /home/openclaw/cashflow-chat
npm install
npm run build
```

### 2. Environment Setup

Copy the environment file and configure:

```bash
cp .env.example .env
nano .env
```

Required environment variables:
```bash
CASHFLOW_BOT_TOKEN=your_telegram_bot_token
ANTHROPIC_API_KEY=your_anthropic_api_key
```

### 3. Get Telegram Bot Token

1. Message [@BotFather](https://t.me/BotFather) on Telegram
2. Create a new bot with `/newbot`
3. Choose a name and username for your bot
4. Copy the bot token to `.env`

### 4. Database Setup

```bash
npm run setup-db
```

### 5. Run the Bot

Development mode:
```bash
npm run dev
```

Production mode:
```bash
npm start
```

## Usage Examples 💬

### Recording Transactions
```
"Paid rent 25000"
"Got salary 1L from TechCorp"
"Bought groceries 3500"
"Received payment 50000 from ClientName"
```

### Recurring Transactions
```
"Monthly rent 25K"
"Weekly grocery budget 2000"
"Quarterly insurance 15000"
```

### Outstanding Amounts
```
"John owes me 5000"
"I owe 25000 to bank for loan"
"ClientCorp payment due 1L on 2024-01-15"
```

### Reports and Queries
```
"Show summary"
"Monthly report for December"
"Outstanding amounts"
"3 month projection"
```

### Book Management
```
"Switch to Company book"
"/newbook Freelance"
"/books"
```

## Commands 📝

- `/help` - Show help message with examples
- `/books` - List all books and switch between them
- `/newbook <name>` - Create a new accounting book
- `/summary` - Current month financial summary
- `/projection` - 3-month cash flow projection
- `/outstanding` - List pending receivables/payables

## Database Schema 🗄️

The application uses SQLite with the following main tables:

- **users** - Telegram user profiles with default settings
- **books** - Separate accounting books (personal, business, etc.)
- **transactions** - All income/expense records
- **recurring** - Recurring transaction templates
- **outstanding** - Receivables and payables tracking

## Deployment 🚀

### Systemd Service

1. Copy service file:
```bash
sudo cp cashflow-chat.service /etc/systemd/system/
```

2. Enable and start:
```bash
sudo systemctl daemon-reload
sudo systemctl enable cashflow-chat
sudo systemctl start cashflow-chat
```

3. Check status:
```bash
sudo systemctl status cashflow-chat
sudo journalctl -u cashflow-chat -f
```

### PM2 Alternative

```bash
npm install -g pm2
pm2 start dist/index.js --name cashflow-chat
pm2 save
pm2 startup
```

## Configuration ⚙️

### Environment Variables

- `CASHFLOW_BOT_TOKEN` - Telegram bot token (required)
- `ANTHROPIC_API_KEY` - Anthropic API key for LLM (required)
- `NODE_ENV` - Environment (development/production)
- `DATABASE_PATH` - SQLite database path (optional)

### Number Format Support

The bot understands Indian number formats:
- `1K` = 1,000
- `1L` or `1 lakh` = 1,00,000
- `1Cr` or `1 crore` = 1,00,00,000

### Currency Support

Default currency is INR (Indian Rupees) with proper formatting:
- ₹1,000 displayed as ₹1K
- ₹1,00,000 displayed as ₹1L
- ₹1,00,00,000 displayed as ₹1Cr

## LLM Integration 🧠

The bot uses Anthropic's Claude API to parse natural language input into structured transaction data. The LLM understands:

- Transaction types (income/expense)
- Categories (fixed/variable)
- Amounts with Indian number formats
- Dates in various formats
- Counterparty information
- Transaction descriptions

## Development 👨‍💻

### Project Structure

```
src/
├── bot.ts                 # Main Telegram bot logic
├── index.ts              # Application entry point
├── database/
│   ├── connection.ts     # Database connection setup
│   └── schema.sql        # Database schema
├── services/
│   ├── database.ts       # Database service layer
│   ├── llm-parser.ts     # LLM message parsing
│   └── reports.ts        # Report generation
├── types/
│   └── index.ts          # TypeScript type definitions
└── scripts/
    └── setup-database.ts # Database initialization
```

### Adding New Features

1. **New Transaction Types**: Update types in `src/types/index.ts`
2. **New LLM Intents**: Add to parser in `src/services/llm-parser.ts`
3. **New Reports**: Extend `src/services/reports.ts`
4. **New Commands**: Add to `src/bot.ts`

### Testing

Run the development server with hot reload:
```bash
npm run watch
```

Build for production:
```bash
npm run build
```

## Security 🔒

- Database stored locally with proper permissions
- API keys stored in environment variables
- Systemd service runs with restricted permissions
- No sensitive data logged

## Troubleshooting 🔧

### Common Issues

1. **Bot not responding**:
   - Check if service is running: `sudo systemctl status cashflow-chat`
   - Check logs: `sudo journalctl -u cashflow-chat -f`
   - Verify bot token is correct

2. **LLM parsing errors**:
   - Verify ANTHROPIC_API_KEY is set correctly
   - Check API quota and billing
   - Review logs for specific error messages

3. **Database errors**:
   - Check file permissions on `data/` directory
   - Run database setup: `npm run setup-db`
   - Verify SQLite is installed

4. **Permission denied**:
   - Ensure data directory is writable by service user
   - Check systemd service user configuration

### Logs

View real-time logs:
```bash
sudo journalctl -u cashflow-chat -f
```

View recent logs:
```bash
sudo journalctl -u cashflow-chat --since "1 hour ago"
```

## Contributing 🤝

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License 📄

MIT License - see LICENSE file for details.

## Support 💬

For issues and questions:
1. Check this README
2. Review the logs
3. Create an issue with detailed description

---

**CashFlow Chat** - Making personal finance management as easy as chatting! 💰✨