-- CashFlow Chat Database Schema

-- Users table (Telegram users)
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  telegram_id TEXT UNIQUE NOT NULL,
  name TEXT,
  default_currency TEXT DEFAULT 'INR',
  active_book_id INTEGER,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (active_book_id) REFERENCES books(id)
);

-- Books table (personal, company accounts, etc.)
CREATE TABLE IF NOT EXISTS books (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  currency TEXT DEFAULT 'INR',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Transactions table
CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  book_id INTEGER NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
  category TEXT NOT NULL CHECK(category IN ('fixed', 'variable')),
  amount REAL NOT NULL,
  currency TEXT DEFAULT 'INR',
  description TEXT,
  counterparty TEXT,
  date DATE DEFAULT CURRENT_DATE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
);

-- Recurring transactions table (for projections)
CREATE TABLE IF NOT EXISTS recurring (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  book_id INTEGER NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
  category TEXT DEFAULT 'fixed',
  amount REAL NOT NULL,
  currency TEXT DEFAULT 'INR',
  description TEXT,
  counterparty TEXT,
  frequency TEXT DEFAULT 'monthly' CHECK(frequency IN ('weekly', 'monthly', 'quarterly', 'yearly')),
  next_due DATE,
  active BOOLEAN DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
);

-- Outstanding amounts (receivables/payables)
CREATE TABLE IF NOT EXISTS outstanding (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  book_id INTEGER NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('receivable', 'payable')),
  amount REAL NOT NULL,
  currency TEXT DEFAULT 'INR',
  counterparty TEXT NOT NULL,
  description TEXT,
  due_date DATE,
  status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'partial', 'settled')),
  settled_amount REAL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_users_telegram_id ON users(telegram_id);
CREATE INDEX IF NOT EXISTS idx_books_user_id ON books(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_book_id ON transactions(book_id);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
CREATE INDEX IF NOT EXISTS idx_recurring_book_id ON recurring(book_id);
CREATE INDEX IF NOT EXISTS idx_recurring_next_due ON recurring(next_due);
CREATE INDEX IF NOT EXISTS idx_outstanding_book_id ON outstanding(book_id);
CREATE INDEX IF NOT EXISTS idx_outstanding_status ON outstanding(status);
CREATE INDEX IF NOT EXISTS idx_outstanding_due_date ON outstanding(due_date);