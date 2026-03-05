# CashFlow Chat Deployment Guide

## Prerequisites ✅

- ✅ Node.js 18+ (already installed)
- ✅ SQLite 3 (included with better-sqlite3)
- ✅ Build tools (already installed: build-essential, python3)
- ✅ Anthropic API Key (already configured on server)

## Quick Start (5 minutes)

### 1. Get Telegram Bot Token

1. Message [@BotFather](https://t.me/BotFather) on Telegram
2. Send `/newbot`
3. Choose a name (e.g., "My CashFlow Bot")
4. Choose a username (e.g., "my_cashflow_bot")
5. Copy the bot token provided

### 2. Configure Environment

```bash
cd /home/openclaw/cashflow-chat

# Edit .env file with your bot token
nano .env
```

Update these lines:
```
CASHFLOW_BOT_TOKEN=your_telegram_bot_token_here
ANTHROPIC_API_KEY=your_anthropic_api_key  # Usually already set
```

### 3. Build and Initialize Database

```bash
npm run build
npm run setup-db
```

### 4. Test the Bot

Start in development mode:
```bash
npm run dev
```

Expected output:
```
🤖 Initializing database...
✅ Database initialized successfully
🚀 Starting CashFlow Chat bot...
✅ CashFlow Chat is running!
```

Then test by:
1. Finding your bot on Telegram
2. Sending a test message like "Paid rent 25000"
3. Bot should respond with a transaction confirmation

### 5. Deploy as Systemd Service

```bash
# Copy service file
sudo cp cashflow-chat.service /etc/systemd/system/

# Reload systemd daemon
sudo systemctl daemon-reload

# Enable auto-start
sudo systemctl enable cashflow-chat

# Start the service
sudo systemctl start cashflow-chat

# Check status
sudo systemctl status cashflow-chat

# View logs
sudo journalctl -u cashflow-chat -f
```

## Verification Checklist

- [ ] Telegram bot token obtained and added to .env
- [ ] ANTHROPIC_API_KEY is set in environment
- [ ] Database initialized successfully (`npm run setup-db`)
- [ ] Dev server runs without errors (`npm run dev`)
- [ ] Bot responds to test messages on Telegram
- [ ] Systemd service installed and running
- [ ] Logs are clean with no errors

## Testing Commands

Once the bot is running, you can test these features:

```
# Record a transaction
Paid rent 25000

# Get a salary
Got salary 1L from TechCorp

# Set recurring payment
Monthly electricity 3000

# Record outstanding
John owes me 5000

# View summary
Show summary

# See commands
/help
```

## Troubleshooting

### Bot not responding
```bash
sudo systemctl restart cashflow-chat
sudo journalctl -u cashflow-chat -n 50
```

### Database errors
```bash
# Recreate database
rm data/cashflow.db
npm run setup-db
```

### Permission issues
```bash
# Check permissions
ls -la /home/openclaw/cashflow-chat/data/

# Fix if needed
sudo chown openclaw:openclaw /home/openclaw/cashflow-chat/data/
```

### API errors
- Verify `ANTHROPIC_API_KEY` is correct
- Check API quota in Anthropic dashboard
- Verify internet connectivity

## Production Checklist

- [ ] Environment variables set in .env
- [ ] Database backed up
- [ ] Systemd service configured
- [ ] Logs monitored with journalctl
- [ ] Regular backups scheduled for data/cashflow.db
- [ ] Service auto-restart enabled
- [ ] Firewall allows outbound connections (for Telegram and Anthropic APIs)

## Logs and Monitoring

View real-time logs:
```bash
sudo journalctl -u cashflow-chat -f
```

View logs from last hour:
```bash
sudo journalctl -u cashflow-chat --since "1 hour ago"
```

View last 100 lines:
```bash
sudo journalctl -u cashflow-chat -n 100
```

## Database Backup

```bash
# Backup database
cp data/cashflow.db data/cashflow.db.backup.$(date +%Y%m%d)

# Schedule regular backups with cron
crontab -e

# Add this line for daily backups at 2 AM
0 2 * * * cp /home/openclaw/cashflow-chat/data/cashflow.db /home/openclaw/cashflow-chat/data/backups/cashflow.db.$(date +\%Y\%m\%d)
```

## Stopping the Service

```bash
sudo systemctl stop cashflow-chat
```

## Restarting the Service

```bash
sudo systemctl restart cashflow-chat
```

## Viewing Service Status

```bash
sudo systemctl status cashflow-chat
```

## Removing the Service

```bash
# Stop the service
sudo systemctl stop cashflow-chat

# Disable it
sudo systemctl disable cashflow-chat

# Remove the file
sudo rm /etc/systemd/system/cashflow-chat.service

# Reload systemd
sudo systemctl daemon-reload
```

## Next Steps

1. Test all features with the bot
2. Create accounting books for different purposes
3. Start recording transactions
4. Review monthly summaries and projections
5. Monitor logs for any issues

---

**CashFlow Chat is now ready for production deployment!** 🚀