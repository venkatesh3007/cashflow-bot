// Database model types

export interface User {
  id: number;
  telegram_id: string;
  name?: string;
  default_currency: string;
  active_book_id?: number;
  created_at: string;
}

export interface Book {
  id: number;
  user_id: number;
  name: string;
  currency: string;
  created_at: string;
}

export interface Transaction {
  id: number;
  book_id: number;
  type: 'income' | 'expense';
  category: 'fixed' | 'variable';
  amount: number;
  currency: string;
  description?: string;
  counterparty?: string;
  date: string;
  created_at: string;
}

export interface RecurringTransaction {
  id: number;
  book_id: number;
  type: 'income' | 'expense';
  category: 'fixed' | 'variable';
  amount: number;
  currency: string;
  description?: string;
  counterparty?: string;
  frequency: 'weekly' | 'monthly' | 'quarterly' | 'yearly';
  next_due: string;
  active: boolean;
  created_at: string;
}

export interface Outstanding {
  id: number;
  book_id: number;
  type: 'receivable' | 'payable';
  amount: number;
  currency: string;
  counterparty: string;
  description?: string;
  due_date?: string;
  status: 'pending' | 'partial' | 'settled';
  settled_amount: number;
  created_at: string;
}

// LLM parsing types

export type ParsedIntent = 
  | 'record_transaction'
  | 'record_recurring'
  | 'record_outstanding'
  | 'settle_outstanding'
  | 'switch_book'
  | 'summary'
  | 'projection'
  | 'list_outstanding'
  | 'unknown';

export interface ParsedTransaction {
  intent: 'record_transaction';
  type: 'income' | 'expense';
  category?: 'fixed' | 'variable';
  amount: number;
  currency?: string;
  description?: string;
  counterparty?: string;
  date?: string;
}

export interface ParsedRecurring {
  intent: 'record_recurring';
  type: 'income' | 'expense';
  category?: 'fixed' | 'variable';
  amount: number;
  currency?: string;
  description?: string;
  counterparty?: string;
  frequency: 'weekly' | 'monthly' | 'quarterly' | 'yearly';
}

export interface ParsedOutstanding {
  intent: 'record_outstanding';
  type: 'receivable' | 'payable';
  amount: number;
  currency?: string;
  counterparty: string;
  description?: string;
  due_date?: string;
}

export interface ParsedSettlement {
  intent: 'settle_outstanding';
  counterparty?: string;
  amount?: number;
  outstanding_id?: number;
}

export interface ParsedBookSwitch {
  intent: 'switch_book';
  book_name: string;
}

export interface ParsedSummary {
  intent: 'summary';
  period?: 'monthly' | 'quarterly' | 'yearly';
  month?: number;
  year?: number;
}

export interface ParsedProjection {
  intent: 'projection';
  months?: number;
}

export interface ParsedListOutstanding {
  intent: 'list_outstanding';
  type?: 'receivable' | 'payable';
}

export interface ParsedUnknown {
  intent: 'unknown';
  message?: string;
}

export type ParsedMessage = 
  | ParsedTransaction
  | ParsedRecurring
  | ParsedOutstanding
  | ParsedSettlement
  | ParsedBookSwitch
  | ParsedSummary
  | ParsedProjection
  | ParsedListOutstanding
  | ParsedUnknown;

// Report types

export interface MonthlySummary {
  month: number;
  year: number;
  currency: string;
  total_income: number;
  total_expenses: number;
  net_amount: number;
  income_by_category: {
    fixed: number;
    variable: number;
  };
  expenses_by_category: {
    fixed: number;
    variable: number;
  };
  transaction_count: number;
}

export interface OutstandingReport {
  total_receivables: number;
  total_payables: number;
  net_outstanding: number;
  currency: string;
  receivables: Outstanding[];
  payables: Outstanding[];
  aging: {
    overdue: Outstanding[];
    due_within_week: Outstanding[];
    due_within_month: Outstanding[];
    future: Outstanding[];
  };
}

export interface ProjectionData {
  month: number;
  year: number;
  projected_income: number;
  projected_expenses: number;
  net_projection: number;
  currency: string;
  recurring_income: RecurringTransaction[];
  recurring_expenses: RecurringTransaction[];
  known_receivables: Outstanding[];
  known_payables: Outstanding[];
}