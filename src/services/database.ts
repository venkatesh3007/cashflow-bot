import { getDatabase } from '../database/connection';
import { User, Book, Transaction, RecurringTransaction, Outstanding } from '../types';

// User service
export class UserService {
  private db = getDatabase();

  findByTelegramId(telegramId: string): User | null {
    const stmt = this.db.prepare('SELECT * FROM users WHERE telegram_id = ?');
    return stmt.get(telegramId) as User | null;
  }

  create(telegramId: string, name?: string): User {
    const stmt = this.db.prepare(`
      INSERT INTO users (telegram_id, name)
      VALUES (?, ?)
    `);
    
    const result = stmt.run(telegramId, name || null);
    
    // Create default "Personal" book for new user
    const bookService = new BookService();
    const defaultBook = bookService.create(Number(result.lastInsertRowid), 'Personal');
    
    // Update user's active_book_id
    this.updateActiveBook(Number(result.lastInsertRowid), defaultBook.id);
    
    return this.findById(Number(result.lastInsertRowid))!;
  }

  findById(id: number): User | null {
    const stmt = this.db.prepare('SELECT * FROM users WHERE id = ?');
    return stmt.get(id) as User | null;
  }

  updateActiveBook(userId: number, bookId: number): void {
    const stmt = this.db.prepare('UPDATE users SET active_book_id = ? WHERE id = ?');
    stmt.run(bookId, userId);
  }

  updateName(userId: number, name: string): void {
    const stmt = this.db.prepare('UPDATE users SET name = ? WHERE id = ?');
    stmt.run(name, userId);
  }
}

// Book service
export class BookService {
  private db = getDatabase();

  create(userId: number, name: string, currency: string = 'INR'): Book {
    const stmt = this.db.prepare(`
      INSERT INTO books (user_id, name, currency)
      VALUES (?, ?, ?)
    `);
    
    const result = stmt.run(userId, name, currency);
    return this.findById(Number(result.lastInsertRowid))!;
  }

  findById(id: number): Book | null {
    const stmt = this.db.prepare('SELECT * FROM books WHERE id = ?');
    return stmt.get(id) as Book | null;
  }

  findByUserId(userId: number): Book[] {
    const stmt = this.db.prepare('SELECT * FROM books WHERE user_id = ? ORDER BY created_at DESC');
    return stmt.all(userId) as Book[];
  }

  findByUserIdAndName(userId: number, name: string): Book | null {
    const stmt = this.db.prepare('SELECT * FROM books WHERE user_id = ? AND name = ? COLLATE NOCASE');
    return stmt.get(userId, name) as Book | null;
  }

  delete(id: number, userId: number): boolean {
    // Don't allow deleting if it's the last book
    const userBooks = this.findByUserId(userId);
    if (userBooks.length <= 1) {
      return false;
    }

    const stmt = this.db.prepare('DELETE FROM books WHERE id = ? AND user_id = ?');
    const result = stmt.run(id, userId);
    return result.changes > 0;
  }
}

// Transaction service
export class TransactionService {
  private db = getDatabase();

  create(transaction: Omit<Transaction, 'id' | 'created_at'>): Transaction {
    const stmt = this.db.prepare(`
      INSERT INTO transactions (book_id, type, category, amount, currency, description, counterparty, date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const result = stmt.run(
      transaction.book_id,
      transaction.type,
      transaction.category,
      transaction.amount,
      transaction.currency,
      transaction.description || null,
      transaction.counterparty || null,
      transaction.date
    );
    
    return this.findById(Number(result.lastInsertRowid))!;
  }

  findById(id: number): Transaction | null {
    const stmt = this.db.prepare('SELECT * FROM transactions WHERE id = ?');
    return stmt.get(id) as Transaction | null;
  }

  findByBookId(bookId: number, limit?: number): Transaction[] {
    const limitClause = limit ? `LIMIT ${limit}` : '';
    const stmt = this.db.prepare(`
      SELECT * FROM transactions 
      WHERE book_id = ? 
      ORDER BY date DESC, created_at DESC 
      ${limitClause}
    `);
    return stmt.all(bookId) as Transaction[];
  }

  findByBookIdAndMonth(bookId: number, year: number, month: number): Transaction[] {
    const stmt = this.db.prepare(`
      SELECT * FROM transactions 
      WHERE book_id = ? 
        AND strftime('%Y', date) = ? 
        AND strftime('%m', date) = ?
      ORDER BY date DESC
    `);
    return stmt.all(bookId, year.toString(), month.toString().padStart(2, '0')) as Transaction[];
  }

  delete(id: number, bookId: number): boolean {
    const stmt = this.db.prepare('DELETE FROM transactions WHERE id = ? AND book_id = ?');
    const result = stmt.run(id, bookId);
    return result.changes > 0;
  }

  getMonthlyTotals(bookId: number, year: number, month: number) {
    const stmt = this.db.prepare(`
      SELECT 
        type,
        category,
        SUM(amount) as total,
        COUNT(*) as count
      FROM transactions 
      WHERE book_id = ? 
        AND strftime('%Y', date) = ? 
        AND strftime('%m', date) = ?
      GROUP BY type, category
    `);
    
    return stmt.all(bookId, year.toString(), month.toString().padStart(2, '0'));
  }
}

// Recurring transaction service
export class RecurringService {
  private db = getDatabase();

  create(recurring: Omit<RecurringTransaction, 'id' | 'created_at'>): RecurringTransaction {
    const stmt = this.db.prepare(`
      INSERT INTO recurring (book_id, type, category, amount, currency, description, counterparty, frequency, next_due, active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const result = stmt.run(
      recurring.book_id,
      recurring.type,
      recurring.category,
      recurring.amount,
      recurring.currency,
      recurring.description || null,
      recurring.counterparty || null,
      recurring.frequency,
      recurring.next_due,
      recurring.active
    );
    
    return this.findById(Number(result.lastInsertRowid))!;
  }

  findById(id: number): RecurringTransaction | null {
    const stmt = this.db.prepare('SELECT * FROM recurring WHERE id = ?');
    return stmt.get(id) as RecurringTransaction | null;
  }

  findByBookId(bookId: number): RecurringTransaction[] {
    const stmt = this.db.prepare(`
      SELECT * FROM recurring 
      WHERE book_id = ? AND active = 1
      ORDER BY next_due ASC
    `);
    return stmt.all(bookId) as RecurringTransaction[];
  }

  findDue(bookId: number, beforeDate: string): RecurringTransaction[] {
    const stmt = this.db.prepare(`
      SELECT * FROM recurring 
      WHERE book_id = ? 
        AND active = 1 
        AND next_due <= ?
      ORDER BY next_due ASC
    `);
    return stmt.all(bookId, beforeDate) as RecurringTransaction[];
  }

  updateNextDue(id: number, nextDue: string): void {
    const stmt = this.db.prepare('UPDATE recurring SET next_due = ? WHERE id = ?');
    stmt.run(nextDue, id);
  }

  delete(id: number, bookId: number): boolean {
    const stmt = this.db.prepare('DELETE FROM recurring WHERE id = ? AND book_id = ?');
    const result = stmt.run(id, bookId);
    return result.changes > 0;
  }

  deactivate(id: number, bookId: number): boolean {
    const stmt = this.db.prepare('UPDATE recurring SET active = 0 WHERE id = ? AND book_id = ?');
    const result = stmt.run(id, bookId);
    return result.changes > 0;
  }
}

// Outstanding service
export class OutstandingService {
  private db = getDatabase();

  create(outstanding: Omit<Outstanding, 'id' | 'created_at'>): Outstanding {
    const stmt = this.db.prepare(`
      INSERT INTO outstanding (book_id, type, amount, currency, counterparty, description, due_date, status, settled_amount)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const result = stmt.run(
      outstanding.book_id,
      outstanding.type,
      outstanding.amount,
      outstanding.currency,
      outstanding.counterparty,
      outstanding.description || null,
      outstanding.due_date || null,
      outstanding.status,
      outstanding.settled_amount
    );
    
    return this.findById(Number(result.lastInsertRowid))!;
  }

  findById(id: number): Outstanding | null {
    const stmt = this.db.prepare('SELECT * FROM outstanding WHERE id = ?');
    return stmt.get(id) as Outstanding | null;
  }

  findByBookId(bookId: number): Outstanding[] {
    const stmt = this.db.prepare(`
      SELECT * FROM outstanding 
      WHERE book_id = ?
      ORDER BY due_date ASC, created_at DESC
    `);
    return stmt.all(bookId) as Outstanding[];
  }

  findByBookIdAndType(bookId: number, type: 'receivable' | 'payable'): Outstanding[] {
    const stmt = this.db.prepare(`
      SELECT * FROM outstanding 
      WHERE book_id = ? AND type = ?
      ORDER BY due_date ASC, created_at DESC
    `);
    return stmt.all(bookId, type) as Outstanding[];
  }

  findByCounterparty(bookId: number, counterparty: string): Outstanding[] {
    const stmt = this.db.prepare(`
      SELECT * FROM outstanding 
      WHERE book_id = ? AND counterparty = ? AND status != 'settled'
      ORDER BY due_date ASC
    `);
    return stmt.all(bookId, counterparty) as Outstanding[];
  }

  settle(id: number, amount?: number): boolean {
    const outstanding = this.findById(id);
    if (!outstanding) return false;

    const settleAmount = amount || outstanding.amount;
    const newSettledAmount = outstanding.settled_amount + settleAmount;
    
    let newStatus: 'pending' | 'partial' | 'settled';
    if (newSettledAmount >= outstanding.amount) {
      newStatus = 'settled';
    } else if (newSettledAmount > 0) {
      newStatus = 'partial';
    } else {
      newStatus = 'pending';
    }

    const stmt = this.db.prepare(`
      UPDATE outstanding 
      SET settled_amount = ?, status = ?
      WHERE id = ?
    `);
    
    const result = stmt.run(newSettledAmount, newStatus, id);
    return result.changes > 0;
  }

  delete(id: number, bookId: number): boolean {
    const stmt = this.db.prepare('DELETE FROM outstanding WHERE id = ? AND book_id = ?');
    const result = stmt.run(id, bookId);
    return result.changes > 0;
  }

  getTotals(bookId: number): { receivables: number; payables: number } {
    const stmt = this.db.prepare(`
      SELECT 
        type,
        SUM(amount - settled_amount) as total
      FROM outstanding 
      WHERE book_id = ? AND status != 'settled'
      GROUP BY type
    `);
    
    const results = stmt.all(bookId) as Array<{ type: string; total: number }>;
    
    let receivables = 0;
    let payables = 0;
    
    results.forEach(result => {
      if (result.type === 'receivable') {
        receivables = result.total;
      } else if (result.type === 'payable') {
        payables = result.total;
      }
    });
    
    return { receivables, payables };
  }
}