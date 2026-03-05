import Anthropic from '@anthropic-ai/sdk';
import { ParsedMessage } from '../types';

// Initialize Anthropic client
const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

const SYSTEM_PROMPT = `You are a financial transaction parser for a personal/business accounting system. 
Given a natural language message, extract structured data and return JSON only.

Extract:
- intent: "record_transaction" | "record_recurring" | "record_outstanding" | "settle_outstanding" | "switch_book" | "summary" | "projection" | "list_outstanding" | "unknown"

For "record_transaction":
- type: "income" | "expense" 
- category: "fixed" | "variable" (default "variable")
- amount: number (required)
- currency: string (default "INR")
- description: string (optional)
- counterparty: string (optional - who paid/received)
- date: string in YYYY-MM-DD format (default today)

For "record_recurring":
- Same as transaction plus:
- frequency: "weekly" | "monthly" | "quarterly" | "yearly"

For "record_outstanding":
- type: "receivable" | "payable"
- amount: number
- currency: string (default "INR") 
- counterparty: string (required)
- description: string (optional)
- due_date: string in YYYY-MM-DD format (optional)

For "settle_outstanding":
- counterparty: string (optional)
- amount: number (optional - partial settlement)

For "switch_book":
- book_name: string

For "summary":
- period: "monthly" | "quarterly" | "yearly" (optional)
- month: number 1-12 (optional)
- year: number (optional)

For "projection":
- months: number (default 3)

For "list_outstanding":
- type: "receivable" | "payable" (optional)

IMPORTANT NUMBER FORMATS:
- 1L = 1 lakh = 100,000
- 1Cr = 1 crore = 10,000,000  
- 1K = 1,000
- Convert to actual numbers

EXAMPLES:
"Paid rent 25000" → {"intent": "record_transaction", "type": "expense", "category": "fixed", "amount": 25000, "description": "rent", "currency": "INR"}

"Got salary 1L from TechCorp" → {"intent": "record_transaction", "type": "income", "category": "fixed", "amount": 100000, "counterparty": "TechCorp", "description": "salary", "currency": "INR"}

"Monthly rent 25K" → {"intent": "record_recurring", "type": "expense", "category": "fixed", "amount": 25000, "description": "rent", "frequency": "monthly", "currency": "INR"}

"John owes me 5000" → {"intent": "record_outstanding", "type": "receivable", "amount": 5000, "counterparty": "John", "currency": "INR"}

"Show summary" → {"intent": "summary"}

"Switch to company book" → {"intent": "switch_book", "book_name": "company"}

Return only valid JSON. If unclear, use intent "unknown".`;

export async function parseMessage(text: string): Promise<ParsedMessage> {
  try {
    if (!process.env.ANTHROPIC_API_KEY) {
      console.error('ANTHROPIC_API_KEY not found in environment');
      return { intent: 'unknown', message: 'LLM service not configured' };
    }

    const message = await anthropic.messages.create({
      model: 'claude-3-haiku-20240307',
      max_tokens: 500,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: 'user',
          content: text
        }
      ]
    });

    const responseText = message.content[0];
    if (responseText.type !== 'text') {
      throw new Error('Unexpected response type from Anthropic');
    }

    // Parse JSON response
    const parsed = JSON.parse(responseText.text) as ParsedMessage;
    
    // Validate and sanitize the parsed result
    return validateParsedMessage(parsed);

  } catch (error) {
    console.error('LLM parsing error:', error);
    
    // Fallback: try to extract basic patterns
    const fallback = extractBasicPatterns(text);
    return fallback;
  }
}

function validateParsedMessage(parsed: any): ParsedMessage {
  // Ensure required fields are present based on intent
  if (!parsed.intent) {
    return { intent: 'unknown', message: 'No intent detected' };
  }

  switch (parsed.intent) {
    case 'record_transaction':
      if (!parsed.type || !parsed.amount) {
        return { intent: 'unknown', message: 'Missing required transaction fields' };
      }
      return {
        intent: 'record_transaction',
        type: parsed.type,
        category: parsed.category || 'variable',
        amount: Math.abs(Number(parsed.amount)),
        currency: parsed.currency || 'INR',
        description: parsed.description,
        counterparty: parsed.counterparty,
        date: parsed.date
      };

    case 'record_recurring':
      if (!parsed.type || !parsed.amount || !parsed.frequency) {
        return { intent: 'unknown', message: 'Missing required recurring fields' };
      }
      return {
        intent: 'record_recurring',
        type: parsed.type,
        category: parsed.category || 'fixed',
        amount: Math.abs(Number(parsed.amount)),
        currency: parsed.currency || 'INR',
        description: parsed.description,
        counterparty: parsed.counterparty,
        frequency: parsed.frequency
      };

    case 'record_outstanding':
      if (!parsed.type || !parsed.amount || !parsed.counterparty) {
        return { intent: 'unknown', message: 'Missing required outstanding fields' };
      }
      return {
        intent: 'record_outstanding',
        type: parsed.type,
        amount: Math.abs(Number(parsed.amount)),
        currency: parsed.currency || 'INR',
        counterparty: parsed.counterparty,
        description: parsed.description,
        due_date: parsed.due_date
      };

    case 'settle_outstanding':
      return {
        intent: 'settle_outstanding',
        counterparty: parsed.counterparty,
        amount: parsed.amount ? Math.abs(Number(parsed.amount)) : undefined,
        outstanding_id: parsed.outstanding_id
      };

    case 'switch_book':
      if (!parsed.book_name) {
        return { intent: 'unknown', message: 'Missing book name' };
      }
      return {
        intent: 'switch_book',
        book_name: parsed.book_name
      };

    case 'summary':
      return {
        intent: 'summary',
        period: parsed.period,
        month: parsed.month,
        year: parsed.year
      };

    case 'projection':
      return {
        intent: 'projection',
        months: parsed.months || 3
      };

    case 'list_outstanding':
      return {
        intent: 'list_outstanding',
        type: parsed.type
      };

    default:
      return { intent: 'unknown', message: 'Unknown intent' };
  }
}

function extractBasicPatterns(text: string): ParsedMessage {
  // Simple fallback patterns for common cases
  const lowerText = text.toLowerCase();

  // Check for summary/report requests
  if (lowerText.includes('summary') || lowerText.includes('report')) {
    return { intent: 'summary' };
  }

  if (lowerText.includes('projection') || lowerText.includes('forecast')) {
    return { intent: 'projection', months: 3 };
  }

  if (lowerText.includes('outstanding') || lowerText.includes('pending')) {
    return { intent: 'list_outstanding' };
  }

  // Try to extract basic transaction patterns
  const amountRegex = /(\d+(?:[.,]\d+)?)\s*(?:k|thousand|l|lakh|cr|crore)?/i;
  const amountMatch = text.match(amountRegex);

  if (amountMatch) {
    let amount = parseFloat(amountMatch[1].replace(',', ''));
    const unit = amountMatch[0].toLowerCase();
    
    if (unit.includes('k') || unit.includes('thousand')) {
      amount *= 1000;
    } else if (unit.includes('l') || unit.includes('lakh')) {
      amount *= 100000;
    } else if (unit.includes('cr') || unit.includes('crore')) {
      amount *= 10000000;
    }

    // Determine if income or expense based on keywords
    const isIncome = lowerText.includes('received') || lowerText.includes('got') || 
                    lowerText.includes('salary') || lowerText.includes('payment received');
    
    return {
      intent: 'record_transaction',
      type: isIncome ? 'income' : 'expense',
      category: 'variable',
      amount: amount,
      currency: 'INR',
      description: text
    };
  }

  return { intent: 'unknown', message: 'Could not parse message' };
}