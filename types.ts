
export enum MemberStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  DEFAULTING = 'DEFAULTING'
}

export enum MemberPosition {
  CHAIR = 'CHAIR',           // Chairperson / Admin (Full access, final loan/notice approvals)
  TREASURER = 'TREASURER',   // Treasurer (Financial postings, ledger, savings management, read loans)
  SECRETARY = 'SECRETARY',   // Secretary (Member registration, group updates, notifications, announcements)
  AUDITOR = 'AUDITOR',       // Auditor (Read-only financial audits, reports, logs)
  MEMBER = 'MEMBER'          // Standard member (No console management privileges)
}

export enum TransactionType {
  SAVINGS = 'SAVINGS',
  LOAN_DISBURSEMENT = 'LOAN_DISBURSEMENT',
  LOAN_REPAYMENT = 'LOAN_REPAYMENT',
  FINE = 'FINE',
  WITHDRAWAL = 'WITHDRAWAL'
}

export enum InterestType {
  FLAT = 'FLAT',
  REDUCING_BALANCE = 'REDUCING_BALANCE'
}

export enum LoanStatus {
  ACTIVE = 'ACTIVE',
  PAID = 'PAID',
  DEFAULTED = 'DEFAULTED'
}

export enum ApplicationStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED'
}

export interface Member {
  id: string;
  name: string;
  memberId: string;
  phone: string;
  joinDate: string;
  status: MemberStatus;
  totalSavings: number;
  totalLoans: number;
  outstandingBalance: number;
  interestEarned?: number;
  groupId?: string; // Associated Group ID
  saccoId?: string; // Associated SACCO ID or Code
  loginCode?: string; // Unique Login Security Code/PIN
  position?: MemberPosition; // System Executive / Administrative Position
  email?: string;
  nationalId?: string;
  occupation?: string;
  address?: string;
}

export interface TransactionRecord {
  id: string;
  memberId: string;
  date: string;
  type: TransactionType;
  amount: number;
  description: string;
  balanceAfter: number;
  loanId?: string;
  dueDate?: string;
}

export interface RolloverRecord {
  id: string;
  date: string;
  type: 'AUTOMATIC' | 'MANUAL';
  previousBalance: number;
  rolledOverAmount: number;
  interestFeeAdded: number;
  newTotalPayable: number;
  note: string;
}

export interface LoanMergeRecord {
  id: string;
  date: string;
  mergedLoanIds?: string[];
  combinedPrincipal?: number;
  combinedTotalPayable?: number;
  combinedPaidAmount?: number;
  addedPrincipal?: number;
  addedTotalPayable?: number;
  previousPrincipal?: number;
  previousTotalPayable?: number;
  newPrincipal?: number;
  newTotalPayable?: number;
  note: string;
}

export interface Loan {
  id: string;
  memberId: string;
  principal: number;
  interestRate: number;
  period: number; // months
  startDate: string;
  interestType: InterestType;
  status: LoanStatus;
  totalPayable: number;
  paidAmount: number;
  purpose?: string;
  lastRolloverDate?: string;
  rolloverCount?: number;
  rolloverHistory?: RolloverRecord[];
  mergedLoanIds?: string[];
  mergedHistory?: LoanMergeRecord[];
}

export type DisbursementChannel = 'MTN' | 'Airtel' | 'M-Pesa' | 'Equity Bank' | 'Stanbic Bank' | 'Cash / OTC';

export type DisbursementStatus = 'AWAITING_ADMIN_APPROVAL' | 'PROCESSING' | 'COMPLETED' | 'REJECTED' | 'ON_HOLD';

export interface DisbursementTransfer {
  id: string;
  applicationId: string;
  loanId?: string;
  memberId: string;
  memberName: string;
  memberCode?: string;
  memberPhone: string;
  amount: number;
  channel: DisbursementChannel;
  accountOrPhone: string;
  status: DisbursementStatus;
  approvedDate: string;
  disbursedDate?: string;
  adminNotes?: string;
  reference?: string;
  purpose?: string;
  principal: number;
  interestRate: number;
  period: number;
  interestType: InterestType;
  saccoId?: string;
  batchId?: string;
  apiPayload?: Record<string, any>;
  apiExecutionStatus?: 'QUEUED_FOR_API' | 'SIMULATED_SUCCESS' | 'API_READY' | 'EXECUTED_BY_ADMIN';
}

export interface LoanApplication {
  id: string;
  memberId: string;
  memberName?: string;
  principal: number;
  interestRate: number;
  period: number;
  interestType: InterestType;
  appliedDate: string;
  status: ApplicationStatus;
  purpose: string;
  rejectionReason?: string;
  saccoId?: string;
  transferId?: string;
  transferStatus?: DisbursementStatus;
}

export interface GroupSummary {
  totalMembers: number;
  totalSavings: number;
  totalLoansIssued: number;
  totalOutstanding: number;
  totalInterestEarned: number;
  defaulterCount: number;
}

export interface Group {
  id: string;
  name: string;
  code: string;
  description: string;
  meetingCycle: 'WEEKLY' | 'MONTHLY';
  meetingDay: string;
  contributionTarget: number;
  createdDate: string;
  saccoId?: string; // Links this solidarity group to its parent SACCO
}

export interface Sacco {
  id: string;
  name: string;
  code: string;
  description: string;
  meetingCycle: 'WEEKLY' | 'MONTHLY';
  meetingDay: string;
  contributionTarget: number;
  createdDate: string;
  status: 'PENDING' | 'APPROVED' | 'SUSPENDED' | 'REJECTED';
  promoterPhone: string;
  contactEmail: string;
  country: string;
  approvedDate?: string;
  password?: string; // Login password for this specific SACCO
  isDefaultPassword?: boolean; // Flag if password is reset to default requiring forced update
  authProvider?: 'password' | 'google';
  googleEmail?: string;
  googleName?: string;
  googleAvatar?: string;
}

export interface Notice {
  id: string;
  title: string;
  content: string;
  date: string;
  imageUrl?: string;
  category: 'Announcement' | 'System' | 'Policy' | 'Update';
  active: boolean;
}

export interface Review {
  id: string;
  author: string;
  role: string;
  rating: number; // 1 to 5 stars
  comment: string;
  date: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
}
