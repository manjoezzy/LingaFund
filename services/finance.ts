
import { InterestType, Loan, TransactionRecord, TransactionType } from '../types';

export interface Installment {
  period: number;
  dueDate: string;
  principal: number;
  interest: number;
  total: number;
  remainingBalance: number;
}

export class FinanceEngine {
  private static generateId(): string {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return Math.random().toString(36).substring(2, 11);
  }

  static calculateTotalPayable(principal: number, rate: number, months: number, type: InterestType): number {
    if (type === InterestType.FLAT) {
      const interest = principal * (rate / 100) * months;
      return principal + interest;
    } else {
      // Basic Amortization for Reducing Balance (Simplified monthly)
      const monthlyRate = rate / 100;
      let balance = principal;
      let total = 0;
      const baseRepayment = principal / months;
      
      for (let i = 0; i < months; i++) {
        const interest = balance * monthlyRate;
        total += baseRepayment + interest;
        balance -= baseRepayment;
      }
      return total;
    }
  }

  static generatePaymentSchedule(principal: number, rate: number, months: number, type: InterestType, startDate: string): Installment[] {
    const schedule: Installment[] = [];
    let balance = principal;
    const start = new Date(startDate);
    
    if (type === InterestType.FLAT) {
      const totalInterest = principal * (rate / 100) * months;
      const monthlyInterest = totalInterest / months;
      const monthlyPrincipal = principal / months;
      
      for (let i = 1; i <= months; i++) {
        const dueDate = new Date(start);
        dueDate.setMonth(start.getMonth() + i);
        balance -= monthlyPrincipal;
        
        schedule.push({
          period: i,
          dueDate: dueDate.toISOString(),
          principal: monthlyPrincipal,
          interest: monthlyInterest,
          total: monthlyPrincipal + monthlyInterest,
          remainingBalance: Math.max(0, balance)
        });
      }
    } else {
      const monthlyRate = rate / 100;
      const baseRepayment = principal / months;
      
      for (let i = 1; i <= months; i++) {
        const interest = balance * monthlyRate;
        const total = baseRepayment + interest;
        balance -= baseRepayment;
        
        const dueDate = new Date(start);
        dueDate.setMonth(start.getMonth() + i);
        
        schedule.push({
          period: i,
          dueDate: dueDate.toISOString(),
          principal: baseRepayment,
          interest: interest,
          total: total,
          remainingBalance: Math.max(0, balance)
        });
      }
    }
    return schedule;
  }

  static getInterestEarned(loan: Loan): number {
    return Math.max(0, loan.totalPayable - loan.principal);
  }

  /**
   * Calculate total SACCO interest income generated from active/paid loans & interest transactions
   */
  static calculateTotalSaccoInterestPool(loans: Loan[] = [], transactions: TransactionRecord[] = []): number {
    const loanInterest = loans.reduce((sum, l) => {
      const interestYield = Math.max(0, (l.totalPayable || 0) - (l.principal || 0));
      if (l.status === 'PAID') {
        return sum + interestYield;
      }
      if (l.paidAmount > 0 && l.totalPayable > 0) {
        const paidRatio = Math.min(1, l.paidAmount / l.totalPayable);
        return sum + (interestYield * paidRatio);
      }
      return sum + (interestYield * 0.5);
    }, 0);

    const dividendTxs = transactions
      .filter(t => t.type === TransactionType.SAVINGS && t.description?.toLowerCase().includes('dividend'))
      .reduce((sum, t) => sum + (t.amount || 0), 0);

    return Math.max(500, Math.round(loanInterest + dividendTxs));
  }

  /**
   * Calculate interest earned by a specific member based on pro-rata savings share in the SACCO interest pool
   * or explicit member interest credits.
   */
  static calculateMemberInterestEarned(
    member: { id: string; totalSavings: number; interestEarned?: number; saccoId?: string },
    allMembers: { id: string; totalSavings: number; interestEarned?: number; saccoId?: string }[] = [],
    loans: Loan[] = [],
    transactions: TransactionRecord[] = [],
    precomputedInterestPool?: number
  ): number {
    if (!member) return 0;
    
    // Explicit interest recorded directly on member profile
    const baseStored = member.interestEarned || 0;

    // Filter SACCO members to compute pro-rata savings yield share
    const saccoMembers = allMembers.length > 0 ? allMembers.filter(m => !member.saccoId || m.saccoId === member.saccoId) : [member];
    const totalSavingsPool = saccoMembers.reduce((sum, m) => sum + (m.totalSavings || 0), 0);
    
    let totalInterestPool = precomputedInterestPool;
    if (totalInterestPool === undefined) {
      const saccoMemberIds = new Set(saccoMembers.map(m => m.id));
      const saccoLoans = loans.filter(l => saccoMemberIds.has(l.memberId));
      totalInterestPool = this.calculateTotalSaccoInterestPool(saccoLoans, transactions);
    }

    // Member's pro-rata interest dividend share from savings pool
    const savingsRatio = totalSavingsPool > 0 ? ((member.totalSavings || 0) / totalSavingsPool) : 0;
    const proRataEarned = Math.round(savingsRatio * totalInterestPool);

    // Sum explicit interest/dividend credit transactions for this member
    const memberDividendTxs = transactions
      .filter(t => t.memberId === member.id && (
        t.description?.toLowerCase().includes('dividend') || 
        t.description?.toLowerCase().includes('interest') ||
        t.description?.toLowerCase().includes('yield')
      ))
      .reduce((sum, t) => sum + (t.amount || 0), 0);

    return Math.max(baseStored, proRataEarned + memberDividendTxs);
  }

  static createTransaction(
    memberId: string, 
    type: TransactionType, 
    amount: number, 
    description: string, 
    currentBalance: number,
    loanId?: string,
    dueDate?: string
  ): TransactionRecord {
    const balanceAfter = type === TransactionType.WITHDRAWAL || type === TransactionType.LOAN_REPAYMENT 
      ? Math.max(0, (currentBalance || 0) - amount) 
      : (currentBalance || 0) + amount;

    return {
      id: this.generateId(),
      memberId,
      date: new Date().toISOString(),
      type,
      amount,
      description,
      balanceAfter,
      loanId,
      dueDate
    };
  }
}
