
import { Member, TransactionRecord, Loan, MemberStatus, MemberPosition, LoanApplication, ApplicationStatus, Group, TransactionType, InterestType, LoanStatus, Sacco, Notice, Review, RolloverRecord, LoanMergeRecord, DisbursementTransfer, DisbursementChannel, DisbursementStatus } from '../types';
import { FinanceEngine } from './finance';

const STORAGE_KEYS = {
  MEMBERS: 'coopflow_members',
  TRANSACTIONS: 'coopflow_transactions',
  LOANS: 'coopflow_loans',
  APPLICATIONS: 'coopflow_loan_applications',
  DISBURSEMENT_TRANSFERS: 'coopflow_disbursement_transfers',
  GROUPS: 'coopflow_groups',
  SACCOS: 'coopflow_saccos',
  NOTICES: 'coopflow_notices',
  REVIEWS: 'coopflow_reviews',
  PIN: 'coopflow_secure_pin',
  THEME: 'coopflow_theme',
  INACTIVITY_TIMEOUT: 'coopflow_inactivity_timeout_minutes'
};

export function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    try {
      return crypto.randomUUID();
    } catch (e) {
      // Fallback
    }
  }
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 9);
}

export class StorageService {
  private static isCheckingRollovers = false;

  private static safeParse<T>(key: string, defaultValue: T): T {
    try {
      const data = localStorage.getItem(key);
      if (!data) return defaultValue;
      return JSON.parse(data) as T;
    } catch (e) {
      console.error(`Error parsing storage key "${key}":`, e);
      return defaultValue;
    }
  }

  static getMembers(): Member[] {
    return this.safeParse<Member[]>(STORAGE_KEYS.MEMBERS, []);
  }

  static saveMembers(members: Member[]) {
    try {
      localStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(members));
    } catch (e) {
      console.error("Storage save error:", e);
    }
  }

  static getTransactions(): TransactionRecord[] {
    return this.safeParse<TransactionRecord[]>(STORAGE_KEYS.TRANSACTIONS, []);
  }

  static saveTransactions(transactions: TransactionRecord[]) {
    try {
      localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(transactions));
    } catch (e) {
      console.error("Storage save error:", e);
    }
  }

  static getLoans(raw: boolean = false): Loan[] {
    const loans = this.safeParse<Loan[]>(STORAGE_KEYS.LOANS, []);
    if (!raw && !this.isCheckingRollovers) {
      this.isCheckingRollovers = true;
      try {
        const processed = this.checkAndProcessAutomaticRollovers(loans);
        this.isCheckingRollovers = false;
        return processed;
      } catch (err) {
        console.error("Auto rollover processing error:", err);
        this.isCheckingRollovers = false;
      }
    }
    return loans;
  }

  static disburseOrAccumulateLoan(newLoanData: {
    memberId: string;
    memberName?: string;
    principal: number;
    interestRate: number;
    period: number;
    interestType: InterestType;
    purpose?: string;
    startDate?: string;
  }): { activeLoan: Loan; isAccumulated: boolean; message: string } {
    const loans = this.getLoans(true);
    const members = this.getMembers();

    const targetMember = members.find(m => 
      (m.id && newLoanData.memberId && String(m.id).toLowerCase() === String(newLoanData.memberId).toLowerCase()) || 
      (m.memberId && newLoanData.memberId && String(m.memberId).toLowerCase() === String(newLoanData.memberId).toLowerCase()) ||
      (m.name && newLoanData.memberId && String(m.name).toLowerCase() === String(newLoanData.memberId).toLowerCase()) ||
      (newLoanData.memberName && m.name && String(m.name).toLowerCase() === String(newLoanData.memberName).toLowerCase())
    );

    const mId = targetMember ? targetMember.id : (newLoanData.memberId || generateUUID());
    const mCode = targetMember ? (targetMember.memberId || '').toLowerCase() : '';
    const mName = targetMember ? (targetMember.name || '').toLowerCase() : (newLoanData.memberName || '').toLowerCase();
    const memberDisplayName = targetMember ? targetMember.name : (newLoanData.memberName || 'Cooperative Member');

    // Search for existing active loan for this member
    const existingActiveLoan = loans.find(l => {
      if (!l || String(l.status).toUpperCase() === LoanStatus.PAID) {
        return false;
      }
      const totalPayable = Number(l.totalPayable) || Number(l.principal) || 0;
      const paidAmount = Number(l.paidAmount) || 0;
      if ((totalPayable - paidAmount) <= 0.01) {
        return false;
      }
      const lMemberId = String(l.memberId || '').toLowerCase();
      const lMemberName = String(l.memberName || '').toLowerCase();
      return (
        (mId && lMemberId === mId.toLowerCase()) ||
        (mCode && lMemberId === mCode) ||
        (mName && lMemberName === mName)
      );
    });

    const nowIso = newLoanData.startDate || new Date().toISOString();
    const principal = Math.max(0, Number(newLoanData.principal) || 0);
    const rate = Math.max(0, Number(newLoanData.interestRate) || 10);
    const period = Math.max(1, Number(newLoanData.period) || 1);
    const interestType = newLoanData.interestType || InterestType.FLAT;

    const calculatedPayable = Math.round(
      FinanceEngine.calculateTotalPayable(principal, rate, period, interestType)
    );
    const newLoanTotalPayable = isNaN(calculatedPayable) || calculatedPayable <= 0 ? principal : calculatedPayable;

    if (existingActiveLoan) {
      // MEMBER HAS AN UNCLEARED ACTIVE LOAN: ACCUMULATE / MERGE TOP-UP INTO EXISTING LOAN
      const prevPrincipal = Number(existingActiveLoan.principal) || 0;
      const prevTotalPayable = Number(existingActiveLoan.totalPayable) || 0;
      const newAccumulatedPrincipal = prevPrincipal + principal;
      const newAccumulatedTotalPayable = prevTotalPayable + newLoanTotalPayable;

      const mergeRecord: LoanMergeRecord = {
        id: `merge-acc-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        date: nowIso,
        mergedLoanIds: [existingActiveLoan.id],
        addedPrincipal: principal,
        addedTotalPayable: newLoanTotalPayable,
        previousPrincipal: prevPrincipal,
        previousTotalPayable: prevTotalPayable,
        newPrincipal: newAccumulatedPrincipal,
        newTotalPayable: newAccumulatedTotalPayable,
        combinedPrincipal: newAccumulatedPrincipal,
        combinedTotalPayable: newAccumulatedTotalPayable,
        combinedPaidAmount: existingActiveLoan.paidAmount || 0,
        note: `Top-up loan addition: +${this.formatCurrency(principal)} principal (+${this.formatCurrency(newLoanTotalPayable)} payable). ${newLoanData.purpose ? 'Purpose: ' + newLoanData.purpose : ''}`
      };

      const updatedActiveLoan: Loan = {
        ...existingActiveLoan,
        memberName: memberDisplayName,
        principal: newAccumulatedPrincipal,
        totalPayable: newAccumulatedTotalPayable,
        status: LoanStatus.ACTIVE,
        purpose: existingActiveLoan.purpose 
          ? `${existingActiveLoan.purpose} | Top-up: ${newLoanData.purpose || 'Credit Add-on'}` 
          : `Top-up: ${newLoanData.purpose || 'Credit Add-on'}`,
        mergedHistory: [...(existingActiveLoan.mergedHistory || []), mergeRecord]
      };

      const updatedLoans = loans.map(l => l.id === existingActiveLoan.id ? updatedActiveLoan : l);
      this.saveLoans(updatedLoans);

      if (mId) {
        this.recalculateMemberLedger(mId);
      }

      return {
        activeLoan: updatedActiveLoan,
        isAccumulated: true,
        message: `New loan top-up (+${this.formatCurrency(principal)}) accumulated into existing active loan #${existingActiveLoan.id.substring(0, 8)}!`
      };
    } else {
      // NO ACTIVE LOAN: CREATE BRAND NEW ACTIVE LOAN
      const activeLoan: Loan = {
        id: generateUUID(),
        memberId: mId,
        memberName: memberDisplayName,
        principal,
        interestRate: rate,
        period,
        startDate: nowIso,
        interestType,
        status: LoanStatus.ACTIVE,
        totalPayable: newLoanTotalPayable,
        paidAmount: 0,
        purpose: newLoanData.purpose || 'Microloan Credit Contract',
        rolloverHistory: [],
        mergedHistory: []
      };

      this.saveLoans([activeLoan, ...loans]);

      if (mId) {
        this.recalculateMemberLedger(mId);
      }

      return {
        activeLoan,
        isAccumulated: false,
        message: `New active loan of ${this.formatCurrency(principal)} issued successfully!`
      };
    }
  }

  static checkAndProcessAutomaticRollovers(existingLoans?: Loan[]): Loan[] {
    const loans = existingLoans || this.safeParse<Loan[]>(STORAGE_KEYS.LOANS, []);
    const members = this.getMembers();
    const transactions = this.getTransactions();
    let hasChanges = false;
    let hasMemberChanges = false;

    const now = new Date();

    const updatedLoans = loans.map(loan => {
      const remainingBalance = (loan.totalPayable || 0) - (loan.paidAmount || 0);
      if (loan.status === LoanStatus.PAID || remainingBalance <= 0) {
        return loan;
      }

      // Reference date: manual rollover or previous auto rollover resets the clock to that date.
      // Automatic rollover activates ONLY if 31+ days elapsed since lastRolloverDate (or startDate if no previous rollover).
      const refDateStr = loan.lastRolloverDate || loan.startDate;
      if (!refDateStr) return loan;

      const refDate = new Date(refDateStr);
      if (isNaN(refDate.getTime())) return loan;

      const diffMs = now.getTime() - refDate.getTime();
      const daysElapsed = Math.floor(diffMs / (1000 * 60 * 60 * 24));

      // Threshold: 31 days elapsed
      if (daysElapsed >= 31) {
        // 30-DAY TOP-UP EXEMPTION RULE:
        // If loan additions/top-ups were merged into this loan less than 30 days ago,
        // rollover fee applies ONLY to the matured balance portion (>= 30 days old).
        const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
        let recentAdditionsPayable = 0;

        if (loan.mergedHistory && loan.mergedHistory.length > 0) {
          loan.mergedHistory.forEach(record => {
            const recDate = new Date(record.date);
            if (!isNaN(recDate.getTime())) {
              const ageMs = now.getTime() - recDate.getTime();
              if (ageMs < THIRTY_DAYS_MS) {
                recentAdditionsPayable += (record.addedTotalPayable || 0);
              }
            }
          });
        }

        const maturedBalance = Math.max(0, remainingBalance - recentAdditionsPayable);

        // If all remaining balance is fresh top-ups (<30 days old), skip fee addition this cycle
        if (maturedBalance <= 0) {
          return loan;
        }

        hasChanges = true;

        const rate = Math.max(1, loan.interestRate || 10);
        let rolloverInterest = Math.round(maturedBalance * (rate / 100));
        if (rolloverInterest <= 0) {
          rolloverInterest = Math.round(maturedBalance * 0.05) || 10;
        }

        const newTotalPayable = Math.round((loan.totalPayable || 0) + rolloverInterest);
        const newRolloverCount = (loan.rolloverCount || 0) + 1;
        const newRolloverDate = now.toISOString();

        const rolloverRecord: RolloverRecord = {
          id: `roll-auto-${now.getTime()}-${Math.floor(Math.random() * 10000)}`,
          date: newRolloverDate,
          type: 'AUTOMATIC',
          previousBalance: remainingBalance,
          rolledOverAmount: maturedBalance,
          interestFeeAdded: rolloverInterest,
          newTotalPayable,
          note: recentAdditionsPayable > 0
            ? `31-Day Automatic Rollover applied to matured balance (${this.formatCurrency(maturedBalance)}). Excluded ${this.formatCurrency(recentAdditionsPayable)} in top-ups (<30 days old).`
            : `31-Day Automatic Rollover (${daysElapsed} days elapsed since ${refDate.toLocaleDateString()})`
        };

        // Update member balance
        const mIdx = members.findIndex(m => 
          m.id === loan.memberId || 
          (m.memberId && loan.memberId && m.memberId.toLowerCase() === loan.memberId.toLowerCase())
        );
        if (mIdx !== -1) {
          members[mIdx].outstandingBalance = Math.round((members[mIdx].outstandingBalance || 0) + rolloverInterest);
          hasMemberChanges = true;
        }

        // Add Transaction record
        transactions.unshift({
          id: `tx-roll-auto-${now.getTime()}-${Math.floor(Math.random() * 10000)}`,
          memberId: loan.memberId,
          date: newRolloverDate,
          type: TransactionType.FINE,
          amount: rolloverInterest,
          description: `[31-DAY AUTOMATIC ROLLOVER] Interest Fee (+${rolloverInterest}) on Loan #${loan.id.substring(0, 8)}`,
          balanceAfter: mIdx !== -1 ? members[mIdx].outstandingBalance : remainingBalance + rolloverInterest,
          loanId: loan.id
        });

        return {
          ...loan,
          totalPayable: newTotalPayable,
          lastRolloverDate: newRolloverDate,
          rolloverCount: newRolloverCount,
          rolloverHistory: [...(loan.rolloverHistory || []), rolloverRecord]
        };
      }

      return loan;
    });

    if (hasChanges) {
      this.saveLoans(updatedLoans);
      if (hasMemberChanges) {
        this.saveMembers(members);
      }
      this.saveTransactions(transactions);
    }

    return updatedLoans;
  }

  static processManualRollover(
    loanId: string, 
    customNote?: string, 
    customRate?: number
  ): { success: boolean; message: string; updatedLoan?: Loan } {
    const loans = this.getLoans(true);
    const loanIndex = loans.findIndex(l => l.id === loanId);
    if (loanIndex === -1) {
      return { success: false, message: 'Loan record not found.' };
    }

    const loan = loans[loanIndex];
    const remainingBalance = (loan.totalPayable || 0) - (loan.paidAmount || 0);
    if (remainingBalance <= 0 || loan.status === LoanStatus.PAID) {
      return { success: false, message: 'Loan is already fully paid off or has no remaining balance.' };
    }

    const now = new Date();
    const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
    let recentAdditionsPayable = 0;

    if (loan.mergedHistory && loan.mergedHistory.length > 0) {
      loan.mergedHistory.forEach(record => {
        const recDate = new Date(record.date);
        if (!isNaN(recDate.getTime())) {
          const ageMs = now.getTime() - recDate.getTime();
          if (ageMs < THIRTY_DAYS_MS) {
            recentAdditionsPayable += (record.addedTotalPayable || 0);
          }
        }
      });
    }

    const maturedBalance = Math.max(0, remainingBalance - recentAdditionsPayable);
    const rate = customRate !== undefined ? customRate : (loan.interestRate || 10);
    
    let rolloverInterest = Math.round(maturedBalance * (rate / 100));
    if (maturedBalance > 0 && rolloverInterest <= 0) {
      rolloverInterest = Math.round(maturedBalance * 0.05) || 10;
    }

    if (maturedBalance <= 0) {
      return {
        success: false,
        message: `Manual rollover cannot be applied yet: Entire remaining balance consists of recent loan top-ups added less than 30 days ago.`
      };
    }

    const newTotalPayable = Math.round((loan.totalPayable || 0) + rolloverInterest);
    const newRolloverCount = (loan.rolloverCount || 0) + 1;
    const newRolloverDate = now.toISOString();

    const rolloverRecord: RolloverRecord = {
      id: `roll-man-${now.getTime()}-${Math.floor(Math.random() * 10000)}`,
      date: newRolloverDate,
      type: 'MANUAL',
      previousBalance: remainingBalance,
      rolledOverAmount: maturedBalance,
      interestFeeAdded: rolloverInterest,
      newTotalPayable,
      note: customNote || (recentAdditionsPayable > 0 
        ? `Manual Rollover on matured balance (${this.formatCurrency(maturedBalance)}). Excluded ${this.formatCurrency(recentAdditionsPayable)} in top-ups (<30 days old).`
        : 'Manual Loan Rollover effected by Loan Officer')
    };

    const updatedLoan: Loan = {
      ...loan,
      totalPayable: newTotalPayable,
      lastRolloverDate: newRolloverDate,
      rolloverCount: newRolloverCount,
      rolloverHistory: [...(loan.rolloverHistory || []), rolloverRecord]
    };

    loans[loanIndex] = updatedLoan;
    this.saveLoans(loans);

    // Update Member's consolidated outstanding balance
    const members = this.getMembers();
    const mIdx = members.findIndex(m => 
      m.id === loan.memberId || 
      (m.memberId && loan.memberId && m.memberId.toLowerCase() === loan.memberId.toLowerCase())
    );
    if (mIdx !== -1) {
      members[mIdx].outstandingBalance = Math.round((members[mIdx].outstandingBalance || 0) + rolloverInterest);
      this.saveMembers(members);
    }

    // Add Audit Transaction
    const transactions = this.getTransactions();
    transactions.unshift({
      id: `tx-roll-man-${now.getTime()}-${Math.floor(Math.random() * 10000)}`,
      memberId: loan.memberId,
      date: newRolloverDate,
      type: TransactionType.FINE,
      amount: rolloverInterest,
      description: `[MANUAL ROLLOVER] Manual Rollover Fee (+${rolloverInterest}) applied to Loan #${loan.id.substring(0, 8)}`,
      balanceAfter: mIdx !== -1 ? members[mIdx].outstandingBalance : remainingBalance + rolloverInterest,
      loanId: loan.id
    });
    this.saveTransactions(transactions);

    return {
      success: true,
      message: `Manual rollover effected successfully! Added ${rolloverInterest} UGX fee. Automatic rollover clock reset for 31 days.`,
      updatedLoan
    };
  }

  static getMemberSubLoans(memberId: string): Loan[] {
    const loans = this.getLoans();
    return loans.filter(l => 
      l.memberId === memberId || 
      (l.memberId && memberId && l.memberId.toLowerCase() === memberId.toLowerCase())
    );
  }

  static getConsolidatedMemberLoanLiability(memberId: string) {
    const subLoans = this.getMemberSubLoans(memberId);
    const activeSubLoans = subLoans.filter(l => l.status === LoanStatus.ACTIVE || (l.totalPayable - l.paidAmount) > 0);
    const totalConsolidatedOutstanding = activeSubLoans.reduce((sum, l) => sum + Math.max(0, l.totalPayable - l.paidAmount), 0);
    
    return {
      totalConsolidatedOutstanding,
      totalLoansCount: subLoans.length,
      activeLoansCount: activeSubLoans.length,
      paidLoansCount: subLoans.filter(l => l.status === LoanStatus.PAID || (l.totalPayable - l.paidAmount) <= 0).length,
      totalPrincipalAcquired: subLoans.reduce((sum, l) => sum + (l.principal || 0), 0),
      totalPayableAcquired: subLoans.reduce((sum, l) => sum + (l.totalPayable || 0), 0),
      totalPaidAmount: subLoans.reduce((sum, l) => sum + (l.paidAmount || 0), 0),
      subLoans
    };
  }

  static saveLoans(loans: Loan[]) {
    try {
      localStorage.setItem(STORAGE_KEYS.LOANS, JSON.stringify(loans));
    } catch (e) {
      console.error("Storage save error:", e);
    }
  }

  static getApplications(): LoanApplication[] {
    return this.safeParse<LoanApplication[]>(STORAGE_KEYS.APPLICATIONS, []);
  }

  static saveApplications(applications: LoanApplication[]) {
    try {
      localStorage.setItem(STORAGE_KEYS.APPLICATIONS, JSON.stringify(applications));
    } catch (e) {
      console.error("Storage save error:", e);
    }
  }

  static getDisbursementTransfers(): DisbursementTransfer[] {
    return this.safeParse<DisbursementTransfer[]>(STORAGE_KEYS.DISBURSEMENT_TRANSFERS, []);
  }

  static saveDisbursementTransfers(transfers: DisbursementTransfer[]) {
    try {
      localStorage.setItem(STORAGE_KEYS.DISBURSEMENT_TRANSFERS, JSON.stringify(transfers));
    } catch (e) {
      console.error("Storage save error:", e);
    }
  }

  static queueLoanForDisbursementTransfer(
    app: LoanApplication, 
    adminNotes?: string, 
    preferredChannel?: DisbursementChannel, 
    accountOrPhone?: string
  ): DisbursementTransfer {
    const members = this.getMembers();
    const targetMember = members.find(m => 
      (m.id && app.memberId && String(m.id).toLowerCase() === String(app.memberId).toLowerCase()) ||
      (m.memberId && app.memberId && String(m.memberId).toLowerCase() === String(app.memberId).toLowerCase()) ||
      (m.name && app.memberId && String(m.name).toLowerCase() === String(app.memberId).toLowerCase()) ||
      (app.memberName && m.name && String(m.name).toLowerCase() === String(app.memberName).toLowerCase())
    );

    const memberId = targetMember ? targetMember.id : app.memberId;
    const memberName = targetMember ? targetMember.name : (app.memberName || 'Cooperative Member');
    const memberPhone = targetMember ? targetMember.phone : '+256700000000';
    const memberCode = targetMember ? targetMember.memberId : 'MBR-GEN';

    const transferId = `tx-disb-order-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const channel = preferredChannel || (memberPhone.startsWith('+25677') || memberPhone.startsWith('+25678') ? 'MTN' : memberPhone.startsWith('+254') ? 'M-Pesa' : 'Airtel');
    const destAccount = accountOrPhone || memberPhone;

    // Prepare standard API JSON payload ready for external payment gateways / Webhooks in the future
    const apiPayload = {
      partnerBatchId: `BATCH-${Date.now()}`,
      transferId,
      applicationId: app.id,
      beneficiary: {
        memberId,
        memberCode,
        fullName: memberName,
        phoneNumber: destAccount,
        currency: this.getCurrencyCode(),
        countryCode: destAccount.startsWith('+254') ? 'KE' : 'UG'
      },
      paymentDetails: {
        amount: Number(app.principal) || 0,
        currency: this.getCurrencyCode(),
        channel,
        purpose: app.purpose || 'Cooperative Loan Disbursement',
        idempotencyKey: `IDEMP-${transferId}`,
        timestamp: new Date().toISOString()
      },
      loanMetadata: {
        interestRate: app.interestRate,
        periodMonths: app.period,
        interestType: app.interestType,
        saccoId: app.saccoId || this.getSaccoId()
      },
      webhookCallbackUrl: 'https://api.lingafund.coop/v1/webhooks/disbursements'
    };

    const newTransfer: DisbursementTransfer = {
      id: transferId,
      applicationId: app.id,
      memberId,
      memberName,
      memberCode,
      memberPhone: destAccount,
      amount: Number(app.principal) || 0,
      channel,
      accountOrPhone: destAccount,
      status: 'AWAITING_ADMIN_APPROVAL',
      approvedDate: new Date().toISOString(),
      purpose: app.purpose || 'Microloan Disbursement',
      principal: Number(app.principal) || 0,
      interestRate: Number(app.interestRate) || 10,
      period: Number(app.period) || 1,
      interestType: app.interestType || InterestType.FLAT,
      saccoId: app.saccoId || this.getSaccoId(),
      adminNotes: adminNotes || 'Approved by Credit Committee - Queued in Financial Area for Transfer Authorization',
      apiPayload,
      apiExecutionStatus: 'QUEUED_FOR_API'
    };

    // Update application status
    const applications = this.getApplications();
    const existingIndex = applications.findIndex(a => a.id === app.id);
    let updatedApps: LoanApplication[];
    if (existingIndex >= 0) {
      updatedApps = applications.map(a => {
        if (a.id === app.id) {
          return {
            ...a,
            status: ApplicationStatus.APPROVED,
            transferId,
            transferStatus: 'AWAITING_ADMIN_APPROVAL' as const
          };
        }
        return a;
      });
    } else {
      const approvedApp: LoanApplication = {
        ...app,
        status: ApplicationStatus.APPROVED,
        transferId,
        transferStatus: 'AWAITING_ADMIN_APPROVAL' as const
      };
      updatedApps = [approvedApp, ...applications];
    }
    this.saveApplications(updatedApps);

    // Save transfer in Financial Area queue
    const transfers = this.getDisbursementTransfers();
    this.saveDisbursementTransfers([newTransfer, ...transfers.filter(t => t.applicationId !== app.id)]);

    return newTransfer;
  }

  static approveAndDisburseApplication(
    app: LoanApplication,
    options?: {
      channel?: DisbursementChannel;
      accountOrPhone?: string;
      adminNotes?: string;
    }
  ): { success: boolean; message: string; activeLoan?: Loan; transaction?: TransactionRecord } {
    try {
      if (!app) {
        return { success: false, message: 'Application object is undefined or invalid.' };
      }

      const allMembers = this.getMembers();
      const targetMember = allMembers.find(m => 
        (m.id && app.memberId && String(m.id).toLowerCase() === String(app.memberId).toLowerCase()) ||
        (m.memberId && app.memberId && String(m.memberId).toLowerCase() === String(app.memberId).toLowerCase()) ||
        (m.name && app.memberId && String(m.name).toLowerCase() === String(app.memberId).toLowerCase()) ||
        (app.memberName && m.name && String(m.name).toLowerCase() === String(app.memberName).toLowerCase())
      );

      const memberId = targetMember ? targetMember.id : (app.memberId || generateUUID());
      const memberName = targetMember ? targetMember.name : (app.memberName || 'Cooperative Member');
      const memberPhone = targetMember ? (targetMember.phone || '+256700000000') : '+256700000000';
      const memberCode = targetMember ? (targetMember.memberId || 'MBR-GEN') : 'MBR-GEN';

      const principal = Math.max(0, Number(app.principal) || 0);
      const rate = Math.max(0, Number(app.interestRate) || 10);
      const period = Math.max(1, Number(app.period) || 1);
      const interestType = app.interestType || InterestType.FLAT;
      const nowIso = new Date().toISOString();

      if (principal <= 0) {
        return { success: false, message: 'Cannot approve loan: Principal must be greater than 0.' };
      }

      const selectedChannel: DisbursementChannel = options?.channel || (memberPhone.startsWith('+25677') || memberPhone.startsWith('+25678') ? 'MTN' : memberPhone.startsWith('+254') ? 'M-Pesa' : 'Airtel');
      const destination = options?.accountOrPhone || memberPhone;
      const transferId = `tx-disb-order-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const referenceCode = selectedChannel.includes('Bank')
        ? `ACH-BANK-${Math.floor(100000 + Math.random() * 900000)}`
        : `${selectedChannel.toUpperCase().replace(/\s+/g, '')}-B2C-${Math.floor(100000 + Math.random() * 900000)}`;

      // 1. Activate or Accumulate Loan into member's active ledger
      const { activeLoan, isAccumulated } = this.disburseOrAccumulateLoan({
        memberId: memberId,
        principal: principal,
        interestRate: rate,
        period: period,
        interestType: interestType,
        purpose: app.purpose || 'Microloan Disbursement',
        startDate: nowIso
      });

      // 2. Register Financial Transaction in General Ledger
      const freshMembers = this.getMembers();
      const updatedTargetMember = freshMembers.find(m => m.id === memberId);
      const transaction = FinanceEngine.createTransaction(
        memberId,
        TransactionType.LOAN_DISBURSEMENT,
        principal,
        isAccumulated
          ? `Disbursed & Transferred Top-up Credit via ${selectedChannel} (${destination}) [Ref: ${referenceCode}]`
          : `Disbursed Loan Payout via ${selectedChannel} (${destination}) [Ref: ${referenceCode}]`,
        updatedTargetMember?.outstandingBalance || principal,
        activeLoan.id
      );

      const transactions = this.getTransactions();
      this.saveTransactions([transaction, ...transactions]);

      // 3. Save completed disbursement transfer in Financial Area
      const newTransfer: DisbursementTransfer = {
        id: transferId,
        applicationId: app.id,
        loanId: activeLoan.id,
        memberId,
        memberName,
        memberCode,
        memberPhone: destination,
        amount: principal,
        channel: selectedChannel,
        accountOrPhone: destination,
        status: 'COMPLETED',
        approvedDate: nowIso,
        disbursedDate: nowIso,
        reference: referenceCode,
        purpose: app.purpose || 'Microloan Disbursement',
        principal: principal,
        interestRate: rate,
        period: period,
        interestType: interestType,
        saccoId: app.saccoId || this.getSaccoId(),
        adminNotes: options?.adminNotes || 'Approved & Disbursed directly by Credit Committee / Officer',
        apiExecutionStatus: 'EXECUTED_BY_ADMIN'
      };

      const transfers = this.getDisbursementTransfers();
      this.saveDisbursementTransfers([newTransfer, ...transfers.filter(t => t.applicationId !== app.id)]);

      // 4. Update application status
      const applications = this.getApplications();
      const existingIndex = applications.findIndex(a => a.id === app.id);
      let updatedApps: LoanApplication[];
      if (existingIndex >= 0) {
        updatedApps = applications.map(a => {
          if (a.id === app.id) {
            return {
              ...a,
              status: ApplicationStatus.APPROVED,
              transferId,
              transferStatus: 'COMPLETED' as const
            };
          }
          return a;
        });
      } else {
        const approvedApp: LoanApplication = {
          ...app,
          status: ApplicationStatus.APPROVED,
          transferId,
          transferStatus: 'COMPLETED' as const
        };
        updatedApps = [approvedApp, ...applications];
      }
      this.saveApplications(updatedApps);

      // 5. Ensure member ledger is recalculated
      this.recalculateMemberLedger(memberId);

      // 6. Add Gateway Log
      try {
        const savedLogs = localStorage.getItem('saccora_payment_logs');
        const logs = savedLogs ? JSON.parse(savedLogs) : [];
        const newLog = {
          id: `log-${Date.now()}`,
          timestamp: nowIso,
          gateway: selectedChannel.includes('Bank') ? (selectedChannel.includes('Equity') ? 'Equity Bank' : 'Stanbic Bank') : (selectedChannel === 'MTN' ? 'MTN' : selectedChannel === 'M-Pesa' ? 'M-Pesa' : 'Airtel'),
          type: 'DISBURSEMENT',
          amount: principal,
          phoneOrAccount: destination,
          status: 'SUCCESS',
          reference: referenceCode
        };
        localStorage.setItem('saccora_payment_logs', JSON.stringify([newLog, ...logs]));
      } catch (err) {
        console.error("Gateway log save error:", err);
      }

      // 7. Log automated SMS alert
      try {
        const smsText = `Saccora Loan Alert: Approved credit of ${this.formatCurrency(principal)} has been disbursed to your account (${destination}). Ref: ${referenceCode}. Thank you!`;
        const savedSMSLogs = localStorage.getItem('saccora_sms_logs');
        const parsedSMSLogs = savedSMSLogs ? JSON.parse(savedSMSLogs) : [];
        const newSMS = {
          id: `sms-${Date.now()}`,
          timestamp: nowIso,
          recipient: memberName,
          phone: destination,
          message: smsText,
          status: 'DELIVERED',
          provider: "Saccora Payment Switch"
        };
        localStorage.setItem('saccora_sms_logs', JSON.stringify([newSMS, ...parsedSMSLogs]));
      } catch (err) {
        console.error("SMS log save error:", err);
      }

      return {
        success: true,
        message: `Loan for ${memberName} approved & disbursed successfully! (${this.formatCurrency(principal)} active in portfolio, Ref: ${referenceCode})`,
        activeLoan,
        transaction
      };
    } catch (error) {
      console.error("Approve and disburse error:", error);
      return {
        success: false,
        message: error instanceof Error ? error.message : String(error)
      };
    }
  }

  static executeDisbursementTransfer(
    transferId: string, 
    options?: { channel?: DisbursementChannel; accountOrPhone?: string; adminNotes?: string; simulatedApi?: boolean }
  ): { success: boolean; message: string; activeLoan?: Loan; transaction?: TransactionRecord } {
    const transfers = this.getDisbursementTransfers();
    const transferIndex = transfers.findIndex(t => t.id === transferId);

    if (transferIndex === -1) {
      return { success: false, message: 'Transfer record not found in Financial Area queue.' };
    }

    const transfer = transfers[transferIndex];
    if (transfer.status === 'COMPLETED') {
      return { success: false, message: 'This transfer has already been executed and disbursed.' };
    }

    const selectedChannel = options?.channel || transfer.channel;
    const destination = options?.accountOrPhone || transfer.accountOrPhone || transfer.memberPhone;
    const nowIso = new Date().toISOString();
    const referenceCode = selectedChannel.includes('Bank')
      ? `ACH-BANK-${Math.floor(100000 + Math.random() * 900000)}`
      : `${selectedChannel.toUpperCase().replace(/\s+/g, '')}-B2C-${Math.floor(100000 + Math.random() * 900000)}`;

    // 1. Activate or Accumulate Loan into member's active ledger
    const { activeLoan, isAccumulated } = this.disburseOrAccumulateLoan({
      memberId: transfer.memberId,
      principal: transfer.principal,
      interestRate: transfer.interestRate,
      period: transfer.period,
      interestType: transfer.interestType,
      purpose: transfer.purpose,
      startDate: nowIso
    });

    // 2. Register Financial Transaction in General Ledger
    const freshMembers = this.getMembers();
    const targetMember = freshMembers.find(m => m.id === transfer.memberId);
    const transaction = FinanceEngine.createTransaction(
      transfer.memberId,
      TransactionType.LOAN_DISBURSEMENT,
      transfer.amount,
      isAccumulated
        ? `Disbursed & Transferred Top-up Credit via ${selectedChannel} (${destination}) [Ref: ${referenceCode}]`
        : `Disbursed Loan Payout via ${selectedChannel} (${destination}) [Ref: ${referenceCode}]`,
      targetMember?.outstandingBalance || transfer.amount,
      activeLoan.id
    );

    const transactions = this.getTransactions();
    this.saveTransactions([transaction, ...transactions]);

    // 3. Mark Transfer as Completed
    const updatedTransfer: DisbursementTransfer = {
      ...transfer,
      channel: selectedChannel,
      accountOrPhone: destination,
      status: 'COMPLETED',
      disbursedDate: nowIso,
      reference: referenceCode,
      loanId: activeLoan.id,
      adminNotes: options?.adminNotes || transfer.adminNotes || 'Authorized and Transferred by Financial Administrator',
      apiExecutionStatus: 'EXECUTED_BY_ADMIN'
    };

    transfers[transferIndex] = updatedTransfer;
    this.saveDisbursementTransfers(transfers);

    // 4. Update linked application if exists
    const applications = this.getApplications();
    const updatedApps = applications.map(a => {
      if (a.id === transfer.applicationId || a.transferId === transfer.id) {
        return {
          ...a,
          status: ApplicationStatus.APPROVED,
          transferStatus: 'COMPLETED' as const
        };
      }
      return a;
    });
    this.saveApplications(updatedApps);

    // 5. Add to Gateway Logs
    try {
      const savedLogs = localStorage.getItem('saccora_payment_logs');
      const logs = savedLogs ? JSON.parse(savedLogs) : [];
      const newLog = {
        id: `log-${Date.now()}`,
        timestamp: nowIso,
        gateway: selectedChannel.includes('Bank') ? (selectedChannel.includes('Equity') ? 'Equity Bank' : 'Stanbic Bank') : (selectedChannel === 'MTN' ? 'MTN' : selectedChannel === 'M-Pesa' ? 'M-Pesa' : 'Airtel'),
        type: 'DISBURSEMENT',
        amount: transfer.amount,
        phoneOrAccount: destination,
        status: 'SUCCESS',
        reference: referenceCode
      };
      localStorage.setItem('saccora_payment_logs', JSON.stringify([newLog, ...logs]));
    } catch (err) {
      console.error("Gateway log save error:", err);
    }

    // 6. Log automated SMS alert
    try {
      const smsText = `Saccora Loan Alert: Approved credit of ${this.formatCurrency(transfer.amount)} has been transferred to your ${selectedChannel} account (${destination}). Ref: ${referenceCode}. Thank you!`;
      const savedSMSLogs = localStorage.getItem('saccora_sms_logs');
      const parsedSMSLogs = savedSMSLogs ? JSON.parse(savedSMSLogs) : [];
      const newSMS = {
        id: `sms-${Date.now()}`,
        timestamp: nowIso,
        recipient: transfer.memberName,
        phone: destination,
        message: smsText,
        status: 'DELIVERED',
        provider: "Saccora Payment Switch"
      };
      localStorage.setItem('saccora_sms_logs', JSON.stringify([newSMS, ...parsedSMSLogs]));
    } catch (err) {
      console.error("SMS log save error:", err);
    }

    return {
      success: true,
      message: `Transfer authorized & executed! Disbursed ${this.formatCurrency(transfer.amount)} to ${transfer.memberName} via ${selectedChannel} (Ref: ${referenceCode}).`,
      activeLoan,
      transaction
    };
  }

  static rejectOrHoldDisbursementTransfer(
    transferId: string, 
    reason: string, 
    action: 'REJECT' | 'HOLD'
  ): { success: boolean; message: string } {
    const transfers = this.getDisbursementTransfers();
    const transferIndex = transfers.findIndex(t => t.id === transferId);

    if (transferIndex === -1) {
      return { success: false, message: 'Transfer record not found in Financial Area queue.' };
    }

    const transfer = transfers[transferIndex];
    const newStatus: DisbursementStatus = action === 'REJECT' ? 'REJECTED' : 'ON_HOLD';

    const updatedTransfer: DisbursementTransfer = {
      ...transfer,
      status: newStatus,
      adminNotes: reason || (action === 'REJECT' ? 'Payout transfer rejected by Financial Administrator' : 'Transfer put on hold pending verification')
    };

    transfers[transferIndex] = updatedTransfer;
    this.saveDisbursementTransfers(transfers);

    return {
      success: true,
      message: `Transfer ${action === 'REJECT' ? 'rejected' : 'placed on hold'}: ${reason}`
    };
  }

  static getGroups(): Group[] {
    return this.safeParse<Group[]>(STORAGE_KEYS.GROUPS, []);
  }

  static saveGroups(groups: Group[]) {
    try {
      localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(groups));
    } catch (e) {
      console.error("Storage save error:", e);
    }
  }

  static getSaccos(): Sacco[] {
    return this.safeParse<Sacco[]>(STORAGE_KEYS.SACCOS, []);
  }

  static saveSaccos(saccos: Sacco[]) {
    try {
      localStorage.setItem(STORAGE_KEYS.SACCOS, JSON.stringify(saccos));
    } catch (e) {
      console.error("Storage save error:", e);
    }
  }

  static getNotices(): Notice[] {
    return this.safeParse<Notice[]>(STORAGE_KEYS.NOTICES, []);
  }

  static saveNotices(notices: Notice[]) {
    try {
      localStorage.setItem(STORAGE_KEYS.NOTICES, JSON.stringify(notices));
    } catch (e) {
      console.error("Storage save error:", e);
    }
  }

  static getReviews(): Review[] {
    return this.safeParse<Review[]>(STORAGE_KEYS.REVIEWS, []);
  }

  static saveReviews(reviews: Review[]) {
    try {
      localStorage.setItem(STORAGE_KEYS.REVIEWS, JSON.stringify(reviews));
    } catch (e) {
      console.error("Storage save error:", e);
    }
  }

  static setPin(pin: string) {
    localStorage.setItem(STORAGE_KEYS.PIN, pin);
  }

  static getPin(): string | null {
    return localStorage.getItem(STORAGE_KEYS.PIN);
  }

  static getSaccoId(): string {
    return localStorage.getItem('coopflow_secure_sacco_id') || 'SACEAST01';
  }

  static setSaccoId(id: string) {
    localStorage.setItem('coopflow_secure_sacco_id', id);
  }

  static getSaccoCode(): string {
    return this.getSaccoId();
  }

  static getSaccoName(): string {
    try {
      const config = localStorage.getItem('saccora_portal_config');
      if (config) {
        const parsed = JSON.parse(config);
        if (parsed.saccoName) return parsed.saccoName;
      }
    } catch (e) {
      // ignore
    }
    return localStorage.getItem('coopflow_sacco_name') || 'SACCORA COOPERATIVE SACCO';
  }

  static getPassword(): string {
    return localStorage.getItem('coopflow_secure_password') || 'admin123';
  }

  static setPassword(password: string) {
    localStorage.setItem('coopflow_secure_password', password);
  }

  static getCurrencyCode(): string {
    try {
      const config = localStorage.getItem('saccora_portal_config');
      if (config) {
        const parsed = JSON.parse(config);
        if (parsed.activeCurrency) {
          return parsed.activeCurrency;
        }
      }
    } catch (e) {
      // ignore
    }
    return 'USD';
  }

  static getCurrencySymbol(): string {
    const code = this.getCurrencyCode();
    switch (code) {
      case 'EUR': return '€';
      case 'UGX': return 'UGX';
      case 'KES': return 'KES';
      case 'TZS': return 'TZS';
      case 'USD':
      default:
        return '$';
    }
  }

  static formatCurrency(amount: number): string {
    const currency = this.getCurrencyCode();
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency,
        maximumFractionDigits: 2
      }).format(amount);
    } catch (e) {
      return `${currency} ${amount.toLocaleString()}`;
    }
  }

  static setTheme(theme: 'light' | 'dark') {
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
  }

  static getTheme(): 'light' | 'dark' {
    return (localStorage.getItem(STORAGE_KEYS.THEME) as 'light' | 'dark') || 'light';
  }

  static getInactivityTimeout(): number {
    const val = localStorage.getItem(STORAGE_KEYS.INACTIVITY_TIMEOUT);
    if (val) {
      const num = parseInt(val, 10);
      if (num === 5 || num === 10 || num === 30) {
        return num;
      }
    }
    return 5; // Default 5 minutes
  }

  static setInactivityTimeout(minutes: number) {
    const validMinutes = minutes === 10 || minutes === 30 ? minutes : 5;
    localStorage.setItem(STORAGE_KEYS.INACTIVITY_TIMEOUT, validMinutes.toString());
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('inactivityTimeoutChange', { detail: validMinutes }));
    }
  }

  static resetSaccoPasswordToDefault(saccoCode: string): { success: boolean; message: string } {
    try {
      const saccos = this.getSaccos();
      let found = false;
      const updated = saccos.map(s => {
        if (s.code === saccoCode || s.id === saccoCode) {
          found = true;
          return {
            ...s,
            password: 'admin123',
            isDefaultPassword: true
          };
        }
        return s;
      });

      if (!found) {
        // If not found in saccos list, create or update fallback
        updated.push({
          id: `sacco-${saccoCode.toLowerCase()}`,
          name: `${saccoCode} Cooperative Circle`,
          code: saccoCode,
          description: 'Community savings and credit circle',
          meetingCycle: 'WEEKLY',
          meetingDay: 'Friday',
          contributionTarget: 100,
          createdDate: new Date().toISOString().split('T')[0],
          status: 'APPROVED',
          promoterPhone: '+256700000000',
          contactEmail: 'contact@saccora.coop',
          country: 'Uganda',
          password: 'admin123',
          isDefaultPassword: true
        });
      }

      this.saveSaccos(updated);
      return {
        success: true,
        message: `Password for SACCO ${saccoCode} successfully reset to default 'admin123'. User will be prompted to create a new password upon login.`
      };
    } catch (e) {
      console.error("Reset password error:", e);
      return { success: false, message: 'Failed to reset SACCO password.' };
    }
  }

  static updateSaccoPassword(saccoCode: string, newPassword: string): { success: boolean; message: string } {
    try {
      const saccos = this.getSaccos();
      const updated = saccos.map(s => {
        if (s.code === saccoCode || s.id === saccoCode) {
          return {
            ...s,
            password: newPassword,
            isDefaultPassword: false
          };
        }
        return s;
      });
      this.saveSaccos(updated);
      this.setPassword(newPassword);
      return {
        success: true,
        message: 'SACCO password updated successfully! Your account is now secured.'
      };
    } catch (e) {
      console.error("Update password error:", e);
      return { success: false, message: 'Failed to update SACCO password.' };
    }
  }

  static processCascadingLoanPayment(
    memberId: string,
    amount: number,
    note?: string,
    dueDate?: string,
    preferredLoanId?: string
  ): { success: boolean; message: string; paidAmountApplied: number; settledLoansCount: number } {
    try {
      const cleanInput = String(memberId || '').trim();
      const cleanLower = cleanInput.toLowerCase();
      const members = this.getMembers();
      const loans = this.getLoans(true);

      let targetMember = members.find(m => 
        (m.id && String(m.id).toLowerCase() === cleanLower) ||
        (m.memberId && String(m.memberId).toLowerCase() === cleanLower) ||
        (m.name && String(m.name).toLowerCase() === cleanLower)
      );

      // If not found directly, check if input was a loanId or matching loan
      let matchedLoanFromId = loans.find(l => 
        (l.id && String(l.id).toLowerCase() === cleanLower) ||
        (preferredLoanId && l.id && String(l.id).toLowerCase() === String(preferredLoanId).toLowerCase())
      );

      if (!targetMember && matchedLoanFromId) {
        targetMember = members.find(m => 
          (m.id && matchedLoanFromId?.memberId && String(m.id).toLowerCase() === String(matchedLoanFromId.memberId).toLowerCase()) ||
          (m.memberId && matchedLoanFromId?.memberId && String(m.memberId).toLowerCase() === String(matchedLoanFromId.memberId).toLowerCase()) ||
          (m.name && matchedLoanFromId?.memberName && String(m.name).toLowerCase() === String(matchedLoanFromId.memberName).toLowerCase())
        );
      }

      if (!preferredLoanId && matchedLoanFromId) {
        preferredLoanId = matchedLoanFromId.id;
      }

      const mId = targetMember ? String(targetMember.id || '').toLowerCase() : cleanLower;
      const mCode = targetMember ? String(targetMember.memberId || '').toLowerCase() : '';
      const mName = targetMember ? String(targetMember.name || '').toLowerCase() : '';
      const prefIdLower = preferredLoanId ? String(preferredLoanId).toLowerCase() : '';

      // Filter loans for this member or matching loan ID
      const activeMemberLoans = loans
        .filter(l => {
          if (!l) return false;
          const lId = String(l.id || '').toLowerCase();
          const lMemberId = String(l.memberId || '').toLowerCase();
          const lMemberName = String(l.memberName || '').toLowerCase();

          const matchesMember = (
            (prefIdLower && lId === prefIdLower) ||
            (mId && lMemberId === mId) ||
            (mCode && lMemberId === mCode) ||
            (mName && lMemberName === mName) ||
            (lId === cleanLower) ||
            (lMemberId === cleanLower)
          );

          if (!matchesMember) return false;

          const totalPayable = Number(l.totalPayable) || Number(l.principal) || 0;
          const paidAmount = Number(l.paidAmount) || 0;
          const remaining = Math.max(0, totalPayable - paidAmount);

          // If preferred loan is explicitly requested, allow it even if small rounding residue exists
          if (prefIdLower && lId === prefIdLower) {
            return remaining > 0.001;
          }

          if (String(l.status).toUpperCase() === LoanStatus.PAID) return false;
          return remaining > 0.01;
        });

      if (activeMemberLoans.length === 0) {
        const memberDisplayName = targetMember?.name || (matchedLoanFromId ? `Loan #${String(matchedLoanFromId.id).substring(0, 8)}` : cleanInput) || 'Member';
        return { 
          success: false, 
          message: `${memberDisplayName} has no active loans with remaining outstanding balance.`, 
          paidAmountApplied: 0, 
          settledLoansCount: 0 
        };
      }

      // Sort loans: preferred loan first, then oldest loans
      if (prefIdLower) {
        activeMemberLoans.sort((a, b) => {
          if (String(a.id).toLowerCase() === prefIdLower) return -1;
          if (String(b.id).toLowerCase() === prefIdLower) return 1;
          return new Date(a.startDate || 0).getTime() - new Date(b.startDate || 0).getTime();
        });
      } else {
        activeMemberLoans.sort((a, b) => new Date(a.startDate || 0).getTime() - new Date(b.startDate || 0).getTime());
      }

      let paymentPool = Math.max(0, Number(amount) || 0);
      if (paymentPool <= 0) {
        return {
          success: false,
          message: 'Please enter a valid repayment amount greater than 0.',
          paidAmountApplied: 0,
          settledLoansCount: 0
        };
      }

      let totalApplied = 0;
      let settledCount = 0;
      const affectedLoanIds: string[] = [];

      for (const loan of activeMemberLoans) {
        if (paymentPool <= 0) break;

        const totalPayable = Number(loan.totalPayable) || Number(loan.principal) || 0;
        const currentPaid = Number(loan.paidAmount) || 0;
        const currentUnpaid = Math.max(0, totalPayable - currentPaid);
        if (currentUnpaid <= 0) continue;

        const applyAmt = Math.min(paymentPool, currentUnpaid);
        const newPaidAmount = Math.round((currentPaid + applyAmt) * 100) / 100;
        loan.paidAmount = newPaidAmount;
        paymentPool = Math.max(0, paymentPool - applyAmt);
        totalApplied += applyAmt;
        const safeId = String(loan.id || 'LOAN');
        affectedLoanIds.push(safeId.substring(0, 8));

        if (loan.paidAmount >= totalPayable - 0.01) {
          loan.paidAmount = totalPayable;
          loan.status = LoanStatus.PAID;
          settledCount++;
        }
      }

      totalApplied = Math.round(totalApplied * 100) / 100;

      // Save updated loans
      this.saveLoans(loans);

      // Create transaction
      const txMemberId = targetMember ? targetMember.id : (activeMemberLoans[0]?.memberId || cleanInput);
      const txDesc = note || `Loan Installment Repayment (${this.formatCurrency(totalApplied)})`;
      const tx = FinanceEngine.createTransaction(
        txMemberId,
        TransactionType.LOAN_REPAYMENT,
        totalApplied,
        txDesc,
        targetMember ? (targetMember.outstandingBalance || 0) : totalApplied,
        affectedLoanIds[0] || undefined,
        dueDate
      );
      this.saveTransactions([...this.getTransactions(), tx]);

      // Recalculate Member Ledger
      if (targetMember) {
        this.recalculateMemberLedger(targetMember.id);
      } else if (txMemberId) {
        this.recalculateMemberLedger(txMemberId);
      }

      const msg = settledCount > 0
        ? `Payment of ${this.formatCurrency(totalApplied)} recorded successfully! Fully settled ${settledCount} loan account(s).`
        : `Payment of ${this.formatCurrency(totalApplied)} recorded successfully across ${affectedLoanIds.length} loan account(s).`;

      return {
        success: true,
        message: msg,
        paidAmountApplied: totalApplied,
        settledLoansCount: settledCount
      };
    } catch (e) {
      console.error("Cascading loan payment error:", e);
      return { success: false, message: 'An error occurred while processing repayment: ' + (e instanceof Error ? e.message : String(e)), paidAmountApplied: 0, settledLoansCount: 0 };
    }
  }

  static recalculateMemberLedger(memberId: string): { success: boolean; totalSavings: number; outstandingBalance: number } {
    try {
      const members = this.getMembers();
      const mIdx = members.findIndex(m => 
        (m.id && String(m.id).toLowerCase() === String(memberId).toLowerCase()) || 
        (m.memberId && String(m.memberId).toLowerCase() === String(memberId).toLowerCase()) ||
        (m.name && String(m.name).toLowerCase() === String(memberId).toLowerCase())
      );
      if (mIdx === -1) return { success: false, totalSavings: 0, outstandingBalance: 0 };

      const m = members[mIdx];
      const mId = String(m.id || '').toLowerCase();
      const mCode = String(m.memberId || '').toLowerCase();
      const mName = String(m.name || '').toLowerCase();

      const txs = this.getTransactions().filter(t => {
        if (!t) return false;
        const tMemId = String(t.memberId || '').toLowerCase();
        return (mId && tMemId === mId) || (mCode && tMemId === mCode);
      });

      const loans = this.getLoans(true).filter(l => {
        if (!l) return false;
        const lMemId = String(l.memberId || '').toLowerCase();
        const lMemName = String(l.memberName || '').toLowerCase();
        return (
          (mId && lMemId === mId) ||
          (mCode && lMemId === mCode) ||
          (mName && lMemName === mName)
        );
      });

      // Recalculate Savings
      let calcSavings = 0;
      txs.forEach(t => {
        if (t.type === TransactionType.SAVINGS) calcSavings += (t.amount || 0);
        else if (t.type === TransactionType.WITHDRAWAL) calcSavings -= (t.amount || 0);
      });
      calcSavings = Math.max(0, calcSavings);

      // Recalculate Loans outstanding
      const calcOutstanding = loans
        .filter(l => l.status === LoanStatus.ACTIVE || ((l.totalPayable || 0) - (l.paidAmount || 0)) > 0)
        .reduce((sum, l) => sum + Math.max(0, (l.totalPayable || 0) - (l.paidAmount || 0)), 0);

      const totalLoansCount = loans.length;

      members[mIdx] = {
        ...members[mIdx],
        totalSavings: Math.round(calcSavings),
        totalLoans: totalLoansCount,
        outstandingBalance: Math.round(calcOutstanding)
      };

      this.saveMembers(members);
      return {
        success: true,
        totalSavings: Math.round(calcSavings),
        outstandingBalance: Math.round(calcOutstanding)
      };
    } catch (e) {
      console.error("Recalculate ledger error:", e);
      return { success: false, totalSavings: 0, outstandingBalance: 0 };
    }
  }

  static consolidateMemberLoans(
    memberId: string, 
    loanIdsToMerge: string[], 
    customNote?: string
  ): { success: boolean; message: string; consolidatedLoan?: Loan } {
    try {
      const allLoans = this.getLoans(true);
      const targetLoans = allLoans.filter(l => loanIdsToMerge.includes(l.id) && l.status === LoanStatus.ACTIVE);

      if (targetLoans.length < 2) {
        return { success: false, message: 'Please select at least 2 active loans to consolidate into a single loan.' };
      }

      const now = new Date();
      const dateStr = now.toISOString();

      let combinedPrincipal = 0;
      let combinedTotalPayable = 0;
      let combinedPaidAmount = 0;
      let combinedRolloverHistory: RolloverRecord[] = [];
      let combinedMergedHistory: LoanMergeRecord[] = [];

      targetLoans.forEach(l => {
        combinedPrincipal += l.principal || 0;
        combinedTotalPayable += l.totalPayable || 0;
        combinedPaidAmount += l.paidAmount || 0;

        if (l.rolloverHistory) {
          combinedRolloverHistory = [...combinedRolloverHistory, ...l.rolloverHistory];
        }
        if (l.mergedHistory) {
          combinedMergedHistory = [...combinedMergedHistory, ...l.mergedHistory];
        }
      });

      const primaryLoan = targetLoans[0];
      const remainingUnpaid = combinedTotalPayable - combinedPaidAmount;

      const mergeRecord: LoanMergeRecord = {
        id: `merge-${now.getTime()}-${Math.floor(Math.random() * 10000)}`,
        date: dateStr,
        mergedLoanIds: targetLoans.map(l => l.id),
        combinedPrincipal,
        combinedTotalPayable,
        combinedPaidAmount,
        note: customNote || `Consolidated ${targetLoans.length} active sub-loans into a single active loan ref #${primaryLoan.id.substring(0, 8)}.`
      };

      const consolidatedLoan: Loan = {
        ...primaryLoan,
        principal: combinedPrincipal,
        totalPayable: combinedTotalPayable,
        paidAmount: combinedPaidAmount,
        status: remainingUnpaid <= 0 ? LoanStatus.PAID : LoanStatus.ACTIVE,
        lastRolloverDate: dateStr,
        purpose: `[CONSOLIDATED LOAN] Combined ${targetLoans.length} sub-loans: ${targetLoans.map(l => l.id.substring(0, 6)).join(', ')}`,
        rolloverHistory: combinedRolloverHistory,
        mergedLoanIds: targetLoans.map(l => l.id),
        mergedHistory: [...combinedMergedHistory, mergeRecord]
      };

      // Mark non-primary sub-loans as PAID/MERGED
      const updatedLoans = allLoans.map(l => {
        if (l.id === primaryLoan.id) {
          return consolidatedLoan;
        } else if (loanIdsToMerge.includes(l.id)) {
          return {
            ...l,
            status: LoanStatus.PAID,
            paidAmount: l.totalPayable,
            purpose: `[MERGED INTO LOAN #${primaryLoan.id.substring(0, 8)}] ${l.purpose || ''}`
          };
        }
        return l;
      });

      this.saveLoans(updatedLoans);

      // Recalculate member ledger
      this.recalculateMemberLedger(memberId);

      // Record transaction log
      const txs = this.getTransactions();
      txs.unshift({
        id: `tx-merge-${now.getTime()}-${Math.floor(Math.random() * 10000)}`,
        memberId,
        date: dateStr,
        type: TransactionType.FINE,
        amount: 0,
        description: `[LOAN MERGE] Consolidated ${targetLoans.length} active loans into single balance (${StorageService.formatCurrency(remainingUnpaid)})`,
        balanceAfter: remainingUnpaid,
        loanId: primaryLoan.id
      });
      this.saveTransactions(txs);

      return {
        success: true,
        message: `Successfully consolidated ${targetLoans.length} loans into 1 active loan!`,
        consolidatedLoan
      };
    } catch (e) {
      console.error("Loan consolidation error:", e);
      return { success: false, message: 'Failed to consolidate member loans.' };
    }
  }

  static clearAll() {
    localStorage.clear();
  }

  static exportData(): string {
    const data = {
      version: '2.5.0',
      exportTimestamp: new Date().toISOString(),
      members: this.getMembers(),
      transactions: this.getTransactions(),
      loans: this.getLoans(true),
      applications: this.getApplications(),
      groups: this.getGroups(),
      saccos: this.getSaccos(),
      notices: this.getNotices(),
      reviews: this.getReviews(),
      disbursementTransfers: this.getDisbursementTransfers()
    };
    return JSON.stringify(data, null, 2);
  }

  static importData(json: string): { success: boolean; message: string } {
    try {
      const data = JSON.parse(json);
      if (Array.isArray(data.members)) this.saveMembers(data.members);
      if (Array.isArray(data.transactions)) this.saveTransactions(data.transactions);
      if (Array.isArray(data.loans)) this.saveLoans(data.loans);
      if (Array.isArray(data.applications)) this.saveApplications(data.applications);
      if (Array.isArray(data.groups)) this.saveGroups(data.groups);
      if (Array.isArray(data.saccos)) this.saveSaccos(data.saccos);
      if (Array.isArray(data.notices)) this.saveNotices(data.notices);
      if (Array.isArray(data.reviews)) this.saveReviews(data.reviews);
      if (Array.isArray(data.disbursementTransfers)) this.saveDisbursementTransfers(data.disbursementTransfers);
      return { success: true, message: 'All cooperative database tables restored successfully!' };
    } catch (e) {
      console.error("Failed to import data", e);
      return { success: false, message: 'Failed to parse database backup JSON file.' };
    }
  }

  static seedData() {
    const existingMembers = localStorage.getItem(STORAGE_KEYS.MEMBERS);
    const existingTransactions = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
    const existingLoans = localStorage.getItem(STORAGE_KEYS.LOANS);
    const existingGroups = localStorage.getItem(STORAGE_KEYS.GROUPS);
    const existingSaccos = localStorage.getItem(STORAGE_KEYS.SACCOS);
    const existingNotices = localStorage.getItem(STORAGE_KEYS.NOTICES);
    const existingReviews = localStorage.getItem(STORAGE_KEYS.REVIEWS);

    const hasMembers = existingMembers && JSON.parse(existingMembers).length > 0;
    const hasTransactions = existingTransactions && JSON.parse(existingTransactions).length > 0;
    const hasLoans = existingLoans && JSON.parse(existingLoans).length > 0;
    const hasGroups = existingGroups && JSON.parse(existingGroups).length > 0;
    const hasSaccos = existingSaccos && JSON.parse(existingSaccos).length > 0;
    const hasNotices = existingNotices && JSON.parse(existingNotices).length > 0;
    const hasReviews = existingReviews && JSON.parse(existingReviews).length > 0;

    // Define standard IDs
    const janeId = 'member-jane-uuid';
    const davidId = 'member-david-uuid';
    const graceId = 'member-grace-uuid';

    if (!hasMembers) {
      // Seed Members associated with SACCO SSA-01 and some with AGC-02 / KBB-03
      const members: Member[] = [
        {
          id: janeId,
          name: 'Jane Namubiru',
          memberId: 'CF20261024',
          phone: '+256772123456',
          joinDate: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
          status: MemberStatus.ACTIVE,
          totalSavings: 1550,
          totalLoans: 500,
          outstandingBalance: 150,
          interestEarned: 125,
          saccoId: 'SSA-01',
          groupId: 'group-1-uuid',
          loginCode: '112233',
          position: MemberPosition.CHAIR
        },
        {
          id: davidId,
          name: 'David Okello',
          memberId: 'CF20264532',
          phone: '+256701987654',
          joinDate: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString(),
          status: MemberStatus.ACTIVE,
          totalSavings: 850,
          totalLoans: 0,
          outstandingBalance: 0,
          interestEarned: 65,
          saccoId: 'SSA-01',
          groupId: 'group-1-uuid',
          loginCode: '445566',
          position: MemberPosition.TREASURER
        },
        {
          id: graceId,
          name: 'Grace Achieng',
          memberId: 'CF20268819',
          phone: '+256782555666',
          joinDate: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
          status: MemberStatus.ACTIVE,
          totalSavings: 2400,
          totalLoans: 1200,
          outstandingBalance: 450,
          interestEarned: 180,
          saccoId: 'SSA-01',
          groupId: 'group-2-uuid',
          loginCode: '778899',
          position: MemberPosition.SECRETARY
        },
        // Members of Agri-Grow Cooperative (AGC-02)
        {
          id: 'member-peter-agc',
          name: 'Peter Semambo',
          memberId: 'AG-2026-1100',
          phone: '+256702223344',
          joinDate: new Date(Date.now() - 50 * 24 * 60 * 60 * 1000).toISOString(),
          status: MemberStatus.ACTIVE,
          totalSavings: 1200,
          totalLoans: 0,
          outstandingBalance: 0,
          interestEarned: 90,
          saccoId: 'AGC-02',
          loginCode: '121212',
          position: MemberPosition.AUDITOR
        },
        {
          id: 'member-sarah-agc',
          name: 'Sarah Atwine',
          memberId: 'AG-2026-1101',
          phone: '+256752998877',
          joinDate: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(),
          status: MemberStatus.ACTIVE,
          totalSavings: 3100,
          totalLoans: 1000,
          outstandingBalance: 400,
          interestEarned: 230,
          saccoId: 'AGC-02',
          loginCode: '343434',
          position: MemberPosition.MEMBER
        },
        // Members of Kampala Boda Boda (KBB-03)
        {
          id: 'member-allan-kbb',
          name: 'Allan Ssebo',
          memberId: 'KB-2026-9090',
          phone: '+256701555444',
          joinDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
          status: MemberStatus.ACTIVE,
          totalSavings: 150,
          totalLoans: 0,
          outstandingBalance: 0,
          interestEarned: 12,
          saccoId: 'KBB-03',
          loginCode: '565656',
          position: MemberPosition.MEMBER
        }
      ];
      this.saveMembers(members);
    }

    if (!hasTransactions) {
      // Seed Transactions
      const transactions: TransactionRecord[] = [
        {
          id: 'tx-1',
          memberId: janeId,
          date: new Date(Date.now() - 50 * 24 * 60 * 60 * 1000).toISOString(),
          type: TransactionType.SAVINGS,
          amount: 1000,
          description: 'Initial Cycle Deposit',
          balanceAfter: 1000
        },
        {
          id: 'tx-2',
          memberId: janeId,
          date: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(),
          type: TransactionType.LOAN_DISBURSEMENT,
          amount: 500,
          description: 'Micro-retail expansion loan disbursement',
          balanceAfter: 1000
        },
        {
          id: 'tx-3',
          memberId: janeId,
          date: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
          type: TransactionType.SAVINGS,
          amount: 550,
          description: 'Weekly Group Contribution',
          balanceAfter: 1550
        },
        {
          id: 'tx-4',
          memberId: janeId,
          date: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString(),
          type: TransactionType.LOAN_REPAYMENT,
          amount: 350,
          description: 'Installment payment 1 & 2',
          balanceAfter: 1550
        },
        {
          id: 'tx-5',
          memberId: davidId,
          date: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(),
          type: TransactionType.SAVINGS,
          amount: 500,
          description: 'Initial Cycle Deposit',
          balanceAfter: 500
        },
        {
          id: 'tx-6',
          memberId: davidId,
          date: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString(),
          type: TransactionType.SAVINGS,
          amount: 350,
          description: 'Weekly Group Contribution',
          balanceAfter: 850
        },
        {
          id: 'tx-7',
          memberId: graceId,
          date: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
          type: TransactionType.SAVINGS,
          amount: 1500,
          description: 'Solidarity share capital purchase',
          balanceAfter: 1500
        },
        {
          id: 'tx-8',
          memberId: graceId,
          date: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
          type: TransactionType.LOAN_DISBURSEMENT,
          amount: 1200,
          description: 'Agribusiness fertilizer loan disbursement',
          balanceAfter: 1500
        },
        {
          id: 'tx-9',
          memberId: graceId,
          date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
          type: TransactionType.SAVINGS,
          amount: 900,
          description: 'Weekly Group Contribution',
          balanceAfter: 2400
        },
        {
          id: 'tx-10',
          memberId: graceId,
          date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
          type: TransactionType.LOAN_REPAYMENT,
          amount: 750,
          description: 'Principal repayment with flat interest',
          balanceAfter: 2400
        }
      ];
      this.saveTransactions(transactions);
    }

    if (!hasLoans) {
      // Seed Loans
      const loans: Loan[] = [
        {
          id: 'loan-jane-uuid',
          memberId: janeId,
          principal: 500,
          interestRate: 10,
          period: 6,
          startDate: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(),
          interestType: InterestType.FLAT,
          status: LoanStatus.ACTIVE,
          totalPayable: 550,
          paidAmount: 350
        },
        {
          id: 'loan-grace-uuid',
          memberId: graceId,
          principal: 1200,
          interestRate: 10,
          period: 12,
          startDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
          interestType: InterestType.REDUCING_BALANCE,
          status: LoanStatus.ACTIVE,
          totalPayable: 1320,
          paidAmount: 750
        }
      ];
      this.saveLoans(loans);
    }

    if (!hasGroups) {
      // Solidarity groups for grouping members in the ACTIVE SACCO (SSA-01)
      const groups: Group[] = [
        {
          id: 'group-1-uuid',
          name: 'LingaFund Solidarity Alpha Group',
          code: 'SSA-GP-01',
          description: 'Pioneering circle of small-scale retail and transport entrepreneurs.',
          meetingCycle: 'WEEKLY',
          meetingDay: 'Wednesday',
          contributionTarget: 1500,
          createdDate: new Date(Date.now() - 100 * 24 * 60 * 60 * 1000).toISOString(),
          saccoId: 'SSA-01'
        },
        {
          id: 'group-2-uuid',
          name: 'Agri-Grow Solidarity Group',
          code: 'SSA-GP-02',
          description: 'Agrarian cooperative focus circle for group farming support.',
          meetingCycle: 'WEEKLY',
          meetingDay: 'Friday',
          contributionTarget: 2000,
          createdDate: new Date(Date.now() - 80 * 24 * 60 * 60 * 1000).toISOString(),
          saccoId: 'SSA-01'
        }
      ];
      this.saveGroups(groups);
    }

    if (!hasSaccos) {
      const saccos: Sacco[] = [
        {
          id: 'sacco-ssa-01',
          name: 'LingaFund Solidarity Alpha SACCO',
          code: 'SSA-01',
          description: 'The premier metropolitan micro-savings and credit cooperative for local market vendors.',
          meetingCycle: 'WEEKLY',
          meetingDay: 'Wednesday',
          contributionTarget: 1500,
          createdDate: new Date(Date.now() - 100 * 24 * 60 * 60 * 1000).toISOString(),
          status: 'APPROVED',
          promoterPhone: '+256772123456',
          contactEmail: 'ssa-admin@lingafund.coop',
          country: 'Uganda',
          approvedDate: new Date(Date.now() - 95 * 24 * 60 * 60 * 1000).toISOString(),
          password: 'admin123'
        },
        {
          id: 'sacco-agc-02',
          name: 'Agri-Grow Cooperative SACCO',
          code: 'AGC-02',
          description: 'Agricultural cooperative providing inputs, crop insurance, and value-addition loans.',
          meetingCycle: 'WEEKLY',
          meetingDay: 'Friday',
          contributionTarget: 2000,
          createdDate: new Date(Date.now() - 80 * 24 * 60 * 60 * 1000).toISOString(),
          status: 'APPROVED',
          promoterPhone: '+256782555666',
          contactEmail: 'agri-grow@lingafund.coop',
          country: 'Uganda',
          approvedDate: new Date(Date.now() - 75 * 24 * 60 * 60 * 1000).toISOString(),
          password: 'grow987'
        },
        {
          id: 'sacco-kbb-03',
          name: 'Kampala Boda Boda Cooperative SACCO',
          code: 'KBB-03',
          description: 'Transport workers microfinance network assisting riders with motor asset purchase plans.',
          meetingCycle: 'WEEKLY',
          meetingDay: 'Monday',
          contributionTarget: 1000,
          createdDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
          status: 'PENDING',
          promoterPhone: '+256701987654',
          contactEmail: 'bodaboda-kla@lingafund.coop',
          country: 'Uganda',
          password: 'boda555'
        },
        {
          id: 'sacco-msc-04',
          name: 'Mbarara Youth Tech Cooperative',
          code: 'MYT-04',
          description: 'Digital skills development savings circle for youth coders, designers and freelancers.',
          meetingCycle: 'MONTHLY',
          meetingDay: 'Saturday',
          contributionTarget: 5000,
          createdDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
          status: 'PENDING',
          promoterPhone: '+256771122334',
          contactEmail: 'mbararayouth@lingafund.coop',
          country: 'Uganda',
          password: 'tech111'
        }
      ];
      this.saveSaccos(saccos);
    }

    if (!hasNotices) {
      const notices: Notice[] = [
        {
          id: 'notice-1',
          title: 'LingaFund Platform Operation Is Fully Live',
          content: 'We are thrilled to unveil our new unified LingaFund platform core! Registered cooperatives can now form internal solidarity circles, manage local savings ratios, and disburse interest-bearing loans instantly under the administrative portal.',
          date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          imageUrl: 'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?w=800&auto=format&fit=crop&q=60',
          category: 'Announcement',
          active: true
        },
        {
          id: 'notice-2',
          title: 'Securing Your Console Access & Encryption Keys',
          content: 'To enhance security and prevent fraudulent postings, platform admins urge all SACCO registrars and content editors to implement regular password rotations and secure login practices. Verify all offline-to-online transactions regularly.',
          date: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          imageUrl: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?w=800&auto=format&fit=crop&q=60',
          category: 'Policy',
          active: true
        }
      ];
      this.saveNotices(notices);
    }

    if (!hasReviews) {
      const reviews: Review[] = [
        {
          id: 'review-1',
          author: 'Proscovia Nakalema',
          role: 'Treasurer, Nile Farmers Sacco',
          rating: 5,
          comment: 'LingaFund has completely revolutionized our record-keeping! The solidarity groups subgrouping feature makes our weekly group meetings and collective savings reconciliation 10x faster and entirely stress-free.',
          date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          status: 'APPROVED'
        },
        {
          id: 'review-2',
          author: 'Ronald Mugisha',
          role: 'Promoter, West Gulu Rice Growers Sacco',
          rating: 5,
          comment: 'Outstanding software. Standardizing solidarity circles separately from the primary registered SACCO body cleared up all confusion in our books. LingaFund is exactly what we needed.',
          date: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          status: 'APPROVED'
        },
        {
          id: 'review-3',
          author: 'John Ssewankambo',
          role: 'Rider, Kampala Boda Boda Sacco',
          rating: 4,
          comment: 'The transparency of seeing our solidarity share allocations on the portal is amazing. I hope they introduce biometric lock logs soon!',
          date: new Date().toISOString().split('T')[0],
          status: 'PENDING'
        }
      ];
      this.saveReviews(reviews);
    }

    // Seed Initial Loan Applications & Disbursement Transfers
    const existingApplications = localStorage.getItem(STORAGE_KEYS.APPLICATIONS);
    const hasApplications = existingApplications && JSON.parse(existingApplications).length > 0;
    if (!hasApplications) {
      const seedApps: LoanApplication[] = [
        {
          id: 'app-seed-01',
          memberId: davidId,
          memberName: 'David Okello',
          principal: 750,
          interestRate: 10,
          period: 4,
          interestType: InterestType.FLAT,
          appliedDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
          status: ApplicationStatus.APPROVED,
          purpose: 'Poultry feed stock expansion',
          saccoId: 'SSA-01',
          transferId: 'tx-disb-seed-01',
          transferStatus: 'AWAITING_ADMIN_APPROVAL'
        },
        {
          id: 'app-seed-02',
          memberId: janeId,
          memberName: 'Jane Namubiru',
          principal: 400,
          interestRate: 8,
          period: 3,
          interestType: InterestType.FLAT,
          appliedDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
          status: ApplicationStatus.PENDING,
          purpose: 'Vegetable kiosk inventory top-up',
          saccoId: 'SSA-01'
        },
        {
          id: 'app-seed-03',
          memberId: 'member-peter-agc',
          memberName: 'Peter Semambo',
          principal: 1500,
          interestRate: 12,
          period: 6,
          interestType: InterestType.REDUCING_BALANCE,
          appliedDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
          status: ApplicationStatus.APPROVED,
          purpose: 'Grain solar drying equipment purchase',
          saccoId: 'AGC-02',
          transferId: 'tx-disb-seed-02',
          transferStatus: 'AWAITING_ADMIN_APPROVAL'
        }
      ];
      this.saveApplications(seedApps);
    }

    const existingTransfers = localStorage.getItem(STORAGE_KEYS.DISBURSEMENT_TRANSFERS);
    const hasTransfers = existingTransfers && JSON.parse(existingTransfers).length > 0;
    if (!hasTransfers) {
      const seedTransfers: DisbursementTransfer[] = [
        {
          id: 'tx-disb-seed-01',
          applicationId: 'app-seed-01',
          memberId: davidId,
          memberName: 'David Okello',
          memberCode: 'CF20264532',
          memberPhone: '+256701987654',
          amount: 750,
          channel: 'Airtel',
          accountOrPhone: '+256701987654',
          status: 'AWAITING_ADMIN_APPROVAL',
          approvedDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
          purpose: 'Poultry feed stock expansion',
          principal: 750,
          interestRate: 10,
          period: 4,
          interestType: InterestType.FLAT,
          saccoId: 'SSA-01',
          adminNotes: 'Approved by Credit Committee - Awaiting Admin Financial Transfer Clearance',
          apiPayload: {
            partnerBatchId: 'BATCH-SEED-01',
            transferId: 'tx-disb-seed-01',
            beneficiary: {
              memberId: davidId,
              memberCode: 'CF20264532',
              fullName: 'David Okello',
              phoneNumber: '+256701987654',
              currency: 'USD'
            },
            paymentDetails: {
              amount: 750,
              currency: 'USD',
              channel: 'Airtel Money',
              purpose: 'Poultry feed stock expansion'
            }
          },
          apiExecutionStatus: 'QUEUED_FOR_API'
        },
        {
          id: 'tx-disb-seed-02',
          applicationId: 'app-seed-03',
          memberId: 'member-peter-agc',
          memberName: 'Peter Semambo',
          memberCode: 'AG-2026-1100',
          memberPhone: '+256702223344',
          amount: 1500,
          channel: 'MTN',
          accountOrPhone: '+256702223344',
          status: 'AWAITING_ADMIN_APPROVAL',
          approvedDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
          purpose: 'Grain solar drying equipment purchase',
          principal: 1500,
          interestRate: 12,
          period: 6,
          interestType: InterestType.REDUCING_BALANCE,
          saccoId: 'AGC-02',
          adminNotes: 'Approved by Agri-Grow Board - Queued for MoMo Payout',
          apiPayload: {
            partnerBatchId: 'BATCH-SEED-02',
            transferId: 'tx-disb-seed-02',
            beneficiary: {
              memberId: 'member-peter-agc',
              memberCode: 'AG-2026-1100',
              fullName: 'Peter Semambo',
              phoneNumber: '+256702223344',
              currency: 'USD'
            },
            paymentDetails: {
              amount: 1500,
              currency: 'USD',
              channel: 'MTN MoMo',
              purpose: 'Grain solar drying equipment purchase'
            }
          },
          apiExecutionStatus: 'QUEUED_FOR_API'
        },
        {
          id: 'tx-disb-seed-00-hist',
          applicationId: 'app-seed-hist',
          loanId: 'loan-grace-uuid',
          memberId: graceId,
          memberName: 'Grace Achieng',
          memberCode: 'CF20268819',
          memberPhone: '+256782555666',
          amount: 1200,
          channel: 'Equity Bank',
          accountOrPhone: 'EQB-0991823901',
          status: 'COMPLETED',
          approvedDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
          disbursedDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
          reference: 'ACH-BANK-991820',
          purpose: 'Agribusiness fertilizer loan disbursement',
          principal: 1200,
          interestRate: 10,
          period: 12,
          interestType: InterestType.REDUCING_BALANCE,
          saccoId: 'SSA-01',
          adminNotes: 'Cleared by Bank ACH Transfer API',
          apiExecutionStatus: 'EXECUTED_BY_ADMIN'
        }
      ];
      this.saveDisbursementTransfers(seedTransfers);
    }
  }
}
