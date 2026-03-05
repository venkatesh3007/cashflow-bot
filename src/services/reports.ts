import { TransactionService, OutstandingService, RecurringService, BookService } from './database';
import { MonthlySummary, OutstandingReport, ProjectionData, RecurringTransaction } from '../types';
import { format, addMonths, isAfter, isBefore, addDays, addWeeks } from 'date-fns';

export class ReportService {
  private transactionService = new TransactionService();
  private outstandingService = new OutstandingService();
  private recurringService = new RecurringService();
  private bookService = new BookService();

  async generateMonthlySummary(bookId: number, year?: number, month?: number): Promise<MonthlySummary> {
    const now = new Date();
    const targetYear = year || now.getFullYear();
    const targetMonth = month || (now.getMonth() + 1);

    // Get book for currency
    const book = this.bookService.findById(bookId);
    if (!book) {
      throw new Error('Book not found');
    }

    // Get transactions for the month
    const transactions = this.transactionService.findByBookIdAndMonth(bookId, targetYear, targetMonth);
    
    // Calculate totals
    const summary: MonthlySummary = {
      month: targetMonth,
      year: targetYear,
      currency: book.currency,
      total_income: 0,
      total_expenses: 0,
      net_amount: 0,
      income_by_category: { fixed: 0, variable: 0 },
      expenses_by_category: { fixed: 0, variable: 0 },
      transaction_count: transactions.length
    };

    // Calculate totals by type and category
    transactions.forEach(transaction => {
      if (transaction.type === 'income') {
        summary.total_income += transaction.amount;
        summary.income_by_category[transaction.category] += transaction.amount;
      } else {
        summary.total_expenses += transaction.amount;
        summary.expenses_by_category[transaction.category] += transaction.amount;
      }
    });

    summary.net_amount = summary.total_income - summary.total_expenses;

    return summary;
  }

  async generateOutstandingReport(bookId: number): Promise<OutstandingReport> {
    const book = this.bookService.findById(bookId);
    if (!book) {
      throw new Error('Book not found');
    }

    const allOutstanding = this.outstandingService.findByBookId(bookId);
    const receivables = allOutstanding.filter(o => o.type === 'receivable' && o.status !== 'settled');
    const payables = allOutstanding.filter(o => o.type === 'payable' && o.status !== 'settled');

    // Calculate totals
    const total_receivables = receivables.reduce((sum, r) => sum + (r.amount - r.settled_amount), 0);
    const total_payables = payables.reduce((sum, p) => sum + (p.amount - p.settled_amount), 0);

    // Aging analysis
    const now = new Date();
    const oneWeekFromNow = addDays(now, 7);
    const oneMonthFromNow = addMonths(now, 1);

    const aging = {
      overdue: allOutstanding.filter(o => o.due_date && isBefore(new Date(o.due_date), now) && o.status !== 'settled'),
      due_within_week: allOutstanding.filter(o => o.due_date && 
        isAfter(new Date(o.due_date), now) && 
        isBefore(new Date(o.due_date), oneWeekFromNow) && 
        o.status !== 'settled'
      ),
      due_within_month: allOutstanding.filter(o => o.due_date && 
        isAfter(new Date(o.due_date), oneWeekFromNow) && 
        isBefore(new Date(o.due_date), oneMonthFromNow) && 
        o.status !== 'settled'
      ),
      future: allOutstanding.filter(o => o.due_date && 
        isAfter(new Date(o.due_date), oneMonthFromNow) && 
        o.status !== 'settled'
      )
    };

    return {
      total_receivables,
      total_payables,
      net_outstanding: total_receivables - total_payables,
      currency: book.currency,
      receivables,
      payables,
      aging
    };
  }

  async generateProjection(bookId: number, months: number = 3): Promise<ProjectionData[]> {
    const book = this.bookService.findById(bookId);
    if (!book) {
      throw new Error('Book not found');
    }

    const projections: ProjectionData[] = [];
    const startDate = new Date();
    
    // Get recurring transactions
    const recurringTransactions = this.recurringService.findByBookId(bookId);
    
    for (let i = 0; i < months; i++) {
      const projectionDate = addMonths(startDate, i);
      const year = projectionDate.getFullYear();
      const month = projectionDate.getMonth() + 1;

      // Calculate projected amounts based on recurring transactions
      let projected_income = 0;
      let projected_expenses = 0;
      const recurring_income: RecurringTransaction[] = [];
      const recurring_expenses: RecurringTransaction[] = [];

      recurringTransactions.forEach(recurring => {
        // Check if this recurring transaction should occur in this month
        const nextDue = new Date(recurring.next_due);
        const projectionMonth = new Date(year, month - 1, 1);
        const projectionMonthEnd = new Date(year, month, 0);

        if (this.shouldOccurInMonth(recurring, projectionMonth, projectionMonthEnd)) {
          if (recurring.type === 'income') {
            projected_income += recurring.amount;
            recurring_income.push(recurring);
          } else {
            projected_expenses += recurring.amount;
            recurring_expenses.push(recurring);
          }
        }
      });

      // Get outstanding items that are due in this month
      const allOutstanding = this.outstandingService.findByBookId(bookId);
      const known_receivables = allOutstanding.filter(o => 
        o.type === 'receivable' && 
        o.status !== 'settled' &&
        o.due_date &&
        this.isInMonth(new Date(o.due_date), year, month)
      );

      const known_payables = allOutstanding.filter(o => 
        o.type === 'payable' && 
        o.status !== 'settled' &&
        o.due_date &&
        this.isInMonth(new Date(o.due_date), year, month)
      );

      // Add outstanding amounts to projections
      known_receivables.forEach(r => projected_income += (r.amount - r.settled_amount));
      known_payables.forEach(p => projected_expenses += (p.amount - p.settled_amount));

      projections.push({
        month,
        year,
        projected_income,
        projected_expenses,
        net_projection: projected_income - projected_expenses,
        currency: book.currency,
        recurring_income,
        recurring_expenses,
        known_receivables,
        known_payables
      });
    }

    return projections;
  }

  private shouldOccurInMonth(recurring: any, monthStart: Date, monthEnd: Date): boolean {
    const nextDue = new Date(recurring.next_due);
    
    // Check if next due date falls within the month
    if (nextDue >= monthStart && nextDue <= monthEnd) {
      return true;
    }

    // For monthly recurring, check if it should occur multiple times in the month
    if (recurring.frequency === 'monthly') {
      // Typically occurs once per month
      return nextDue.getMonth() === monthStart.getMonth() && 
             nextDue.getFullYear() === monthStart.getFullYear();
    }

    // For weekly recurring, check if it occurs within the month
    if (recurring.frequency === 'weekly') {
      let checkDate = new Date(nextDue);
      while (checkDate <= monthEnd) {
        if (checkDate >= monthStart && checkDate <= monthEnd) {
          return true;
        }
        checkDate = addWeeks(checkDate, 1);
      }
    }

    return false;
  }

  private isInMonth(date: Date, year: number, month: number): boolean {
    return date.getFullYear() === year && (date.getMonth() + 1) === month;
  }

  // Format currency for display
  formatCurrency(amount: number, currency: string = 'INR'): string {
    if (currency === 'INR') {
      // Indian number formatting
      if (amount >= 10000000) {
        return `₹${(amount / 10000000).toFixed(2)}Cr`;
      } else if (amount >= 100000) {
        return `₹${(amount / 100000).toFixed(2)}L`;
      } else if (amount >= 1000) {
        return `₹${(amount / 1000).toFixed(1)}K`;
      } else {
        return `₹${amount.toFixed(0)}`;
      }
    } else {
      // Default formatting for other currencies
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency
      }).format(amount);
    }
  }

  // Format reports for Telegram display
  formatMonthlySummaryForTelegram(summary: MonthlySummary): string {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                       'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    
    const emoji = summary.net_amount >= 0 ? '📈' : '📉';
    const netEmoji = summary.net_amount >= 0 ? '💰' : '💸';
    
    return `${emoji} **Monthly Summary - ${monthNames[summary.month - 1]} ${summary.year}**

💵 **Income**: ${this.formatCurrency(summary.total_income, summary.currency)}
    Fixed: ${this.formatCurrency(summary.income_by_category.fixed, summary.currency)}
    Variable: ${this.formatCurrency(summary.income_by_category.variable, summary.currency)}

💳 **Expenses**: ${this.formatCurrency(summary.total_expenses, summary.currency)}
    Fixed: ${this.formatCurrency(summary.expenses_by_category.fixed, summary.currency)}
    Variable: ${this.formatCurrency(summary.expenses_by_category.variable, summary.currency)}

${netEmoji} **Net**: ${this.formatCurrency(summary.net_amount, summary.currency)}
📊 **Transactions**: ${summary.transaction_count}`;
  }

  formatOutstandingReportForTelegram(report: OutstandingReport): string {
    const netEmoji = report.net_outstanding >= 0 ? '💰' : '💸';
    
    let message = `💼 **Outstanding Report**

📥 **Receivables**: ${this.formatCurrency(report.total_receivables, report.currency)}
📤 **Payables**: ${this.formatCurrency(report.total_payables, report.currency)}
${netEmoji} **Net**: ${this.formatCurrency(report.net_outstanding, report.currency)}

⏰ **Aging Analysis**:`;

    if (report.aging.overdue.length > 0) {
      message += `\n🚨 **Overdue (${report.aging.overdue.length})**`;
      report.aging.overdue.slice(0, 3).forEach(item => {
        message += `\n  • ${item.counterparty}: ${this.formatCurrency(item.amount - item.settled_amount, item.currency)}`;
      });
    }

    if (report.aging.due_within_week.length > 0) {
      message += `\n⚠️ **Due This Week (${report.aging.due_within_week.length})**`;
      report.aging.due_within_week.slice(0, 3).forEach(item => {
        message += `\n  • ${item.counterparty}: ${this.formatCurrency(item.amount - item.settled_amount, item.currency)}`;
      });
    }

    if (report.aging.due_within_month.length > 0) {
      message += `\n📅 **Due This Month (${report.aging.due_within_month.length})**`;
    }

    if (report.aging.future.length > 0) {
      message += `\n📆 **Future (${report.aging.future.length})**`;
    }

    return message;
  }

  formatProjectionForTelegram(projections: ProjectionData[]): string {
    let message = `🔮 **3-Month Projection**\n`;
    
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                       'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    
    projections.forEach((proj, index) => {
      const emoji = proj.net_projection >= 0 ? '📈' : '📉';
      message += `\n${emoji} **${monthNames[proj.month - 1]} ${proj.year}**`;
      message += `\n  Income: ${this.formatCurrency(proj.projected_income, proj.currency)}`;
      message += `\n  Expenses: ${this.formatCurrency(proj.projected_expenses, proj.currency)}`;
      message += `\n  Net: ${this.formatCurrency(proj.net_projection, proj.currency)}`;
    });

    const totalIncome = projections.reduce((sum, p) => sum + p.projected_income, 0);
    const totalExpenses = projections.reduce((sum, p) => sum + p.projected_expenses, 0);
    const totalNet = totalIncome - totalExpenses;
    const currency = projections[0]?.currency || 'INR';

    message += `\n\n📊 **3-Month Total**`;
    message += `\n  Income: ${this.formatCurrency(totalIncome, currency)}`;
    message += `\n  Expenses: ${this.formatCurrency(totalExpenses, currency)}`;
    message += `\n  Net: ${this.formatCurrency(totalNet, currency)}`;

    return message;
  }
}