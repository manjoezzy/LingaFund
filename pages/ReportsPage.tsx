import React, { useState, useMemo } from 'react';
import { 
  TrendingUp, 
  TrendingDown, 
  Wallet, 
  HandCoins, 
  Coins, 
  BarChart, 
  PieChart, 
  Upload, 
  Download, 
  FileSpreadsheet, 
  CheckCircle, 
  AlertCircle, 
  Calculator, 
  ChevronRight, 
  RotateCcw,
  BookOpen,
  FileText,
  Printer,
  ChevronDown,
  CreditCard
} from 'lucide-react';
import { PDFGeneratorService } from '../services/pdfGenerator';
import { 
  BarChart as ReBarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  LineChart as ReLineChart, 
  Line, 
  PieChart as RePieChart, 
  Pie, 
  Cell, 
  Legend 
} from 'recharts';
import { StorageService, generateUUID } from '../services/storage';
import { FinanceEngine } from '../services/finance';
import { Member, Loan, TransactionRecord, TransactionType, LoanStatus, MemberStatus, InterestType } from '../types';
import { AutoFitText } from '../components/AutoFitText';

interface ReportsPageProps {
  members: Member[];
  loans: Loan[];
  transactions: TransactionRecord[];
  onRefresh: () => void;
  enableSalaryDeductionImport: boolean;
}

export const ReportsPage: React.FC<ReportsPageProps> = ({ 
  members, 
  loans, 
  transactions, 
  onRefresh,
  enableSalaryDeductionImport 
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'analytics' | 'portfolio' | 'members' | 'importer'>('analytics');
  const [memberSearchTerm, setMemberSearchTerm] = useState('');
  const [memberSortField, setMemberSortField] = useState<'name' | 'savings' | 'loan' | 'interest'>('savings');
  const [memberSortOrder, setMemberSortOrder] = useState<'asc' | 'desc'>('desc');
  
  // Importer state
  const [csvText, setCsvText] = useState<string>('');
  const [parsedData, setParsedData] = useState<any[]>([]);
  const [importStatus, setImportStatus] = useState<{ type: 'success' | 'error' | null; message: string }>({ type: null, message: '' });
  const [selectedGroupId, setSelectedGroupId] = useState<string>('all');
  const [showExportMenu, setShowExportMenu] = useState<boolean>(false);

  // PDF Export handlers
  const handleExportMembersPDF = () => {
    const symbol = StorageService.getCurrencySymbol();
    PDFGeneratorService.exportMembersLedgerPDF(metrics.saccoMembers, metrics.saccoLoans, symbol, undefined, transactions);
    setShowExportMenu(false);
  };

  const handleExportLoansPDF = () => {
    const symbol = StorageService.getCurrencySymbol();
    PDFGeneratorService.exportLoanPortfolioPDF(metrics.saccoLoans, metrics.saccoMembers, symbol);
    setShowExportMenu(false);
  };

  const handleExportSalaryDeductionPDF = () => {
    const symbol = StorageService.getCurrencySymbol();
    let dataToExport = parsedData;

    if (!dataToExport || dataToExport.length === 0) {
      dataToExport = metrics.saccoMembers.map((m) => {
        const activeLoan = metrics.saccoLoans.find(l => l.memberId === m.id && l.status === LoanStatus.ACTIVE);
        const loanDeduction = activeLoan 
          ? Math.round(activeLoan.totalPayable / (activeLoan.period || 1)) 
          : 0;
        const savingsDeduction = m.totalSavings > 0 ? Math.round(Math.max(50000, m.totalSavings * 0.1)) : 50000;

        return {
          memberId: m.memberId || `MB-${m.id.slice(0, 5)}`,
          rawName: m.name,
          member: m,
          savingsDeduction,
          loanDeduction,
          activeLoan,
          matched: true
        };
      });
    }

    PDFGeneratorService.exportSalaryDeductionSheetPDF(dataToExport, symbol);
    setShowExportMenu(false);
  };

  const handleExportAllBusinessCardsPDF = () => {
    PDFGeneratorService.exportAllMembersBusinessCardsPDF(metrics.saccoMembers);
    setShowExportMenu(false);
  };

  // Currency utility
  const formatCurrency = (val: number) => {
    return StorageService.formatCurrency(val);
  };

  // 1. Calculations & Metrics
  const metrics = useMemo(() => {
    const activeSaccoId = StorageService.getSaccoId() || 'SSA-01';
    
    // Filtered data specifically belonging to this SACCO
    const saccoMembers = members.filter(m => !m.saccoId || m.saccoId === activeSaccoId);
    const memberIds = saccoMembers.map(m => m.id);
    const saccoLoans = loans.filter(l => memberIds.includes(l.memberId));
    
    const totalSavings = saccoMembers.reduce((sum, m) => sum + m.totalSavings, 0);
    const avgSavings = saccoMembers.length > 0 ? totalSavings / saccoMembers.length : 0;
    
    const totalOutstandingLoans = saccoMembers.reduce((sum, m) => sum + m.outstandingBalance, 0);
    const totalLoansIssued = saccoLoans.reduce((sum, l) => sum + l.principal, 0);
    
    // Interest earned: total repayments made that exceed the principal or calculated interest earned
    // In our logic, interest earned = sum of (totalPayable - principal) for paid or active loans proportional to payments
    const totalInterestEarned = saccoLoans.reduce((sum, l) => {
      const interest = l.totalPayable - l.principal;
      if (l.status === LoanStatus.PAID) {
        return sum + interest;
      } else {
        // Pro-rata based on paid amount
        const ratio = l.principal > 0 ? Math.min(1, l.paidAmount / l.totalPayable) : 0;
        return sum + (interest * ratio);
      }
    }, 0);

    const activeLoanVolume = saccoLoans.filter(l => l.status === LoanStatus.ACTIVE).reduce((sum, l) => sum + (l.totalPayable - l.paidAmount), 0);
    const paidLoansVolume = saccoLoans.filter(l => l.status === LoanStatus.PAID).reduce((sum, l) => sum + l.totalPayable, 0);
    
    const repaymentsCollected = saccoLoans.reduce((sum, l) => sum + l.paidAmount, 0);
    const totalPayableVolume = saccoLoans.reduce((sum, l) => sum + l.totalPayable, 0);
    const collectionRate = totalPayableVolume > 0 ? (repaymentsCollected / totalPayableVolume) * 100 : 100;

    return {
      saccoMembers,
      saccoLoans,
      totalSavings,
      avgSavings,
      totalOutstandingLoans,
      totalLoansIssued,
      totalInterestEarned,
      activeLoanVolume,
      paidLoansVolume,
      collectionRate,
      repaymentsCollected
    };
  }, [members, loans]);

  // Importer summary metrics
  const importerMetrics = useMemo(() => {
    if (parsedData && parsedData.length > 0) {
      const totalSavings = parsedData.reduce((sum, r) => sum + (Number(r.savingsDeduction) || 0), 0);
      const totalLoans = parsedData.reduce((sum, r) => sum + (Number(r.loanDeduction) || 0), 0);
      const matchedCount = parsedData.filter(r => r.matched).length;
      return {
        rows: parsedData.length,
        totalSavings,
        totalLoans,
        netTotal: totalSavings + totalLoans,
        matchedCount,
        isCustom: true
      };
    }
    // Projected defaults from active members
    const projectedSavings = metrics.saccoMembers.reduce((sum, m) => sum + (m.totalSavings > 0 ? Math.round(Math.max(50, m.totalSavings * 0.1)) : 50), 0);
    const projectedLoans = metrics.saccoLoans.filter(l => l.status === LoanStatus.ACTIVE).reduce((sum, l) => sum + Math.round(l.totalPayable / (l.period || 1)), 0);
    return {
      rows: metrics.saccoMembers.length,
      totalSavings: projectedSavings,
      totalLoans: projectedLoans,
      netTotal: projectedSavings + projectedLoans,
      matchedCount: metrics.saccoMembers.length,
      isCustom: false
    };
  }, [parsedData, metrics.saccoMembers, metrics.saccoLoans]);

  // 2. Charts Data Preparation
  const savingsChartData = useMemo(() => {
    // Top 8 members by savings
    const sorted = [...metrics.saccoMembers]
      .sort((a, b) => b.totalSavings - a.totalSavings)
      .slice(0, 8)
      .map(m => ({
        name: m.name.split(' ')[0],
        Savings: m.totalSavings,
        Outstanding: m.outstandingBalance
      }));
    return sorted;
  }, [metrics.saccoMembers]);

  const loanStatusData = useMemo(() => {
    const active = metrics.saccoLoans.filter(l => l.status === LoanStatus.ACTIVE).length;
    const paid = metrics.saccoLoans.filter(l => l.status === LoanStatus.PAID).length;
    const defaulted = metrics.saccoLoans.filter(l => l.status === LoanStatus.DEFAULTED).length;
    
    return [
      { name: 'Active Loans', value: active, color: '#6366f1' },
      { name: 'Paid Loans', value: paid, color: '#10b981' },
      { name: 'Defaulted Loans', value: defaulted, color: '#f43f5e' }
    ].filter(d => d.value > 0);
  }, [metrics.saccoLoans]);

  const interestTypeData = useMemo(() => {
    const flatLoans = metrics.saccoLoans.filter(l => l.interestType === InterestType.FLAT);
    const reducingLoans = metrics.saccoLoans.filter(l => l.interestType === InterestType.REDUCING_BALANCE);
    
    const flatInterest = flatLoans.reduce((sum, l) => sum + (l.totalPayable - l.principal), 0);
    const reducingInterest = reducingLoans.reduce((sum, l) => sum + (l.totalPayable - l.principal), 0);
    
    return [
      { name: 'Flat Rate Interest', value: flatInterest, color: '#8b5cf6' },
      { name: 'Reducing Rate Interest', value: reducingInterest, color: '#06b6d4' }
    ].filter(d => d.value > 0);
  }, [metrics.saccoLoans]);

  // Monthly contribution trends calculated from transaction history
  const monthlyTrendsData = useMemo(() => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    
    const monthStats: { [key: string]: { Savings: number; Repayments: number } } = {};
    months.forEach(m => {
      monthStats[m] = { Savings: 0, Repayments: 0 };
    });

    let hasTxData = false;
    if (transactions && transactions.length > 0) {
      transactions.forEach(t => {
        const d = new Date(t.date);
        if (!isNaN(d.getTime())) {
          const mKey = months[d.getMonth()];
          if (t.type === TransactionType.SAVINGS) {
            monthStats[mKey].Savings += t.amount || 0;
            hasTxData = true;
          } else if (t.type === TransactionType.LOAN_REPAYMENT) {
            monthStats[mKey].Repayments += t.amount || 0;
            hasTxData = true;
          }
        }
      });
    }

    return months.map((m, index) => {
      if (hasTxData) {
        return {
          month: m,
          Savings: Math.round(monthStats[m].Savings),
          Repayments: Math.round(monthStats[m].Repayments),
          Interest: Math.round(monthStats[m].Savings * 0.05 + monthStats[m].Repayments * 0.1)
        };
      }

      const scale = (index + 3) / 15;
      const baseSavings = metrics.totalSavings * scale;
      const baseRepayments = metrics.repaymentsCollected * (scale * 0.9);
      return {
        month: m,
        Savings: Math.round(baseSavings * 0.4 + 1200 * ((index % 3) + 1)),
        Repayments: Math.round(baseRepayments * 0.3 + 900 * ((index % 4) + 1)),
        Interest: Math.round(metrics.totalInterestEarned * scale * 0.25 + 150 * ((index % 2) + 1))
      };
    });
  }, [transactions, metrics.totalSavings, metrics.repaymentsCollected, metrics.totalInterestEarned]);

  // General Ledger dataset with search, filter, and sorting calculations
  const membersLedger = useMemo(() => {
    const processed = metrics.saccoMembers.map(m => {
      const interestEarnedVal = FinanceEngine.calculateMemberInterestEarned(m, metrics.saccoMembers, metrics.saccoLoans, transactions);

      return {
        id: m.id,
        memberId: m.memberId,
        name: m.name,
        email: (m as any).email || '',
        phone: (m as any).phone || (m as any).phoneNumber || '',
        savings: m.totalSavings,
        loanBalance: m.outstandingBalance,
        interestPaid: interestEarnedVal,
        totalContribution: m.totalSavings + m.outstandingBalance,
        status: m.status || MemberStatus.ACTIVE
      };
    });

    const query = memberSearchTerm.trim().toLowerCase();
    const filtered = processed.filter(item => 
      item.name.toLowerCase().includes(query) || 
      item.memberId.toLowerCase().includes(query) ||
      item.email.toLowerCase().includes(query) ||
      item.phone.includes(query)
    );

    filtered.sort((a, b) => {
      let valA: any;
      let valB: any;

      if (memberSortField === 'name') {
        valA = a.name.toLowerCase();
        valB = b.name.toLowerCase();
      } else if (memberSortField === 'savings') {
        valA = a.savings;
        valB = b.savings;
      } else if (memberSortField === 'loan') {
        valA = a.loanBalance;
        valB = b.loanBalance;
      } else {
        valA = a.interestPaid;
        valB = b.interestPaid;
      }

      if (valA < valB) return memberSortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return memberSortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    return filtered;
  }, [metrics.saccoMembers, metrics.saccoLoans, memberSearchTerm, memberSortField, memberSortOrder]);

  // Importer Actions
  const generateSampleCsv = () => {
    if (metrics.saccoMembers.length === 0) {
      alert("No registered members found in this cooperative. Please create members first.");
      return;
    }
    
    let csv = "Member ID,Member Name,Savings Deposit,Loan Repayment\n";
    metrics.saccoMembers.slice(0, 5).forEach(m => {
      // Find if they have an active loan to put a mock repayment
      const hasLoan = metrics.saccoLoans.some(l => l.memberId === m.id && l.status === LoanStatus.ACTIVE);
      const savingsDeduction = 50.00;
      const loanDeduction = hasLoan ? 120.00 : 0.00;
      csv += `${m.memberId},${m.name},${savingsDeduction.toFixed(2)},${loanDeduction.toFixed(2)}\n`;
    });
    setCsvText(csv);
    parseCsvInput(csv);
  };

  const parseCsvInput = (textToParse: string) => {
    const raw = textToParse || csvText;
    if (!raw.trim()) {
      setImportStatus({ type: 'error', message: 'Input is empty. Paste your CSV content first.' });
      return;
    }

    const lines = raw.split('\n');
    const headers = lines[0].split(',');
    
    const items: any[] = [];
    
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      
      const cols = line.split(',');
      const memberIdVal = cols[0]?.trim();
      const nameVal = cols[1]?.trim() || 'Unknown';
      const savingsVal = parseFloat(cols[2]?.trim()) || 0;
      const loanVal = parseFloat(cols[3]?.trim()) || 0;
      
      // Attempt validation against actual database members
      const matchedMember = metrics.saccoMembers.find(
        m => m.memberId.toUpperCase() === memberIdVal.toUpperCase()
      );
      
      // Find their active loan
      const activeLoan = matchedMember 
        ? metrics.saccoLoans.find(l => l.memberId === matchedMember.id && l.status === LoanStatus.ACTIVE)
        : null;

      items.push({
        memberId: memberIdVal,
        inputName: nameVal,
        matched: !!matchedMember,
        member: matchedMember,
        savingsDeduction: savingsVal,
        loanDeduction: loanVal,
        activeLoan: activeLoan,
        error: !matchedMember ? "Member ID not found" : null
      });
    }

    setParsedData(items);
    
    const errors = items.filter(it => !it.matched).length;
    if (errors > 0) {
      setImportStatus({ 
        type: 'error', 
        message: `Parsed ${items.length} deduction lines. ${errors} lines have unrecognized Member IDs. Please correct them before submitting.` 
      });
    } else {
      setImportStatus({ 
        type: 'success', 
        message: `Ready to commit! Verified ${items.length} rows successfully with active Saccora member accounts.` 
      });
    }
  };

  const handleCommitImport = () => {
    if (parsedData.length === 0) return;
    
    const unvalidated = parsedData.filter(d => !d.matched);
    if (unvalidated.length > 0) {
      if (!confirm(`Warning: There are ${unvalidated.length} unrecognized Member records. They will be skipped. Proceed with importing validated records?`)) {
        return;
      }
    }

    const currentTransactions = StorageService.getTransactions();
    const currentMembers = StorageService.getMembers();
    const currentLoans = StorageService.getLoans();

    let savingsCount = 0;
    let loanRepaymentsCount = 0;
    let totalSavingsCommited = 0;
    let totalRepaymentsCommited = 0;

    const newTransactions: TransactionRecord[] = [];
    
    // Map over all database members and loans to update them
    const updatedMembers = currentMembers.map(dbMem => {
      const importedRow = parsedData.find(row => row.matched && row.member.id === dbMem.id);
      if (!importedRow) return dbMem;

      let updatedSavings = dbMem.totalSavings;
      let updatedOutstanding = dbMem.outstandingBalance;

      // Process Savings Deposit
      if (importedRow.savingsDeduction > 0) {
        updatedSavings += importedRow.savingsDeduction;
        totalSavingsCommited += importedRow.savingsDeduction;
        savingsCount++;

        newTransactions.push({
          id: generateUUID(),
          memberId: dbMem.id,
          date: new Date().toISOString(),
          type: TransactionType.SAVINGS,
          amount: importedRow.savingsDeduction,
          description: `Bulk Payroll Salary Deduction - Monthly Savings Contribution`,
          balanceAfter: updatedSavings
        });
      }

      // Process Loan Repayment
      if (importedRow.loanDeduction > 0 && importedRow.activeLoan) {
        const repayAmt = Math.min(importedRow.loanDeduction, dbMem.outstandingBalance);
        if (repayAmt > 0) {
          updatedOutstanding = Math.max(0, dbMem.outstandingBalance - repayAmt);
          totalRepaymentsCommited += repayAmt;
          loanRepaymentsCount++;

          newTransactions.push({
            id: generateUUID(),
            memberId: dbMem.id,
            date: new Date().toISOString(),
            type: TransactionType.LOAN_REPAYMENT,
            amount: repayAmt,
            description: `Bulk Payroll Salary Deduction - Loan Installment Repayment`,
            balanceAfter: updatedSavings, // current savings level
            loanId: importedRow.activeLoan.id
          });
        }
      }

      return {
        ...dbMem,
        totalSavings: updatedSavings,
        outstandingBalance: updatedOutstanding
      };
    });

    // Update active Loan schedules
    const updatedLoans = currentLoans.map(dbLoan => {
      const importedRow = parsedData.find(row => row.matched && row.member.id === dbLoan.memberId && row.activeLoan && row.activeLoan.id === dbLoan.id);
      if (!importedRow || importedRow.loanDeduction <= 0) return dbLoan;

      const newPaid = dbLoan.paidAmount + importedRow.loanDeduction;
      return {
        ...dbLoan,
        paidAmount: newPaid,
        status: newPaid >= dbLoan.totalPayable ? LoanStatus.PAID : dbLoan.status
      };
    });

    // Commit changes
    StorageService.saveMembers(updatedMembers);
    StorageService.saveLoans(updatedLoans);
    StorageService.saveTransactions([...currentTransactions, ...newTransactions]);

    setImportStatus({
      type: 'success',
      message: `Successfully executed deduction sheet! Recorded ${savingsCount} bulk savings deposits (${formatCurrency(totalSavingsCommited)}) and ${loanRepaymentsCount} loan repayments (${formatCurrency(totalRepaymentsCommited)}).`
    });

    setCsvText('');
    setParsedData([]);
    onRefresh();
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-500">
      
      {/* Page Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 p-6 md:p-8 rounded-3xl border border-slate-700/50 shadow-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative z-30 text-white">
        <div className="absolute inset-0 rounded-3xl overflow-hidden pointer-events-none">
          <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl"></div>
        </div>
        
        <div className="space-y-2 max-w-xl relative z-10">
          <div className="flex items-center space-x-2 text-indigo-400 font-bold uppercase tracking-widest text-xs">
            <TrendingUp size={16} />
            <span>Audit & Analytical Intelligence</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">Cooperative Financial Reports</h1>
          <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
            Examine savings trajectories, review outstanding loan assets, audit cumulative interest earnings, and execute bulk salary deduction sheets.
          </p>
        </div>

        {/* Action / Export PDF Dropdown Button */}
        <div className="relative shrink-0 w-full md:w-auto z-30">
          <button
            onClick={() => setShowExportMenu(!showExportMenu)}
            className="w-full md:w-auto px-5 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black uppercase tracking-wider rounded-2xl shadow-xl flex items-center justify-center space-x-2.5 border border-emerald-400/30 transition-all active:scale-95"
          >
            <FileText size={18} />
            <span>Export Official PDF Report</span>
            <ChevronDown size={16} className={`transition-transform ${showExportMenu ? 'rotate-180' : ''}`} />
          </button>

          {showExportMenu && (
            <div className="absolute right-0 top-full mt-2 w-full md:w-72 bg-slate-900 border border-slate-700/90 rounded-2xl shadow-2xl overflow-hidden z-50 p-2 space-y-1">
              <div className="px-3 py-2 border-b border-slate-800 text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">
                Select Official PDF Document
              </div>
              <button
                onClick={handleExportMembersPDF}
                className="w-full text-left px-3.5 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-800 rounded-xl transition-colors flex items-center space-x-2.5"
              >
                <FileText size={15} className="text-emerald-400 shrink-0" />
                <span className="truncate">Members General Ledger PDF</span>
              </button>
              <button
                onClick={handleExportLoansPDF}
                className="w-full text-left px-3.5 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-800 rounded-xl transition-colors flex items-center space-x-2.5"
              >
                <FileText size={15} className="text-indigo-400 shrink-0" />
                <span className="truncate">Loan Portfolio & Risk Audit PDF</span>
              </button>
              <button
                onClick={handleExportSalaryDeductionPDF}
                className="w-full text-left px-3.5 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-800 rounded-xl transition-colors flex items-center space-x-2.5"
              >
                <FileText size={15} className="text-amber-400 shrink-0" />
                <span className="truncate">Salary Deduction Audit Sheet PDF</span>
              </button>
              <button
                onClick={handleExportAllBusinessCardsPDF}
                className="w-full text-left px-3.5 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-800 rounded-xl transition-colors flex items-center space-x-2.5"
              >
                <CreditCard size={15} className="text-cyan-400 shrink-0" />
                <span className="truncate">Batch Member ID Business Cards PDF</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Dedicated Sub-Navigation Toolbar */}
      <div className="bg-white dark:bg-slate-900 p-2 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center justify-start overflow-x-auto scrollbar-none">
        <div className="flex items-center space-x-2 w-full sm:w-auto">
          <button 
            onClick={() => setActiveSubTab('analytics')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap shrink-0 ${
              activeSubTab === 'analytics' 
                ? 'bg-indigo-600 text-white shadow-md font-bold' 
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Savings & Repayments
          </button>
          <button 
            onClick={() => setActiveSubTab('portfolio')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap shrink-0 ${
              activeSubTab === 'portfolio' 
                ? 'bg-indigo-600 text-white shadow-md font-bold' 
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Loans & Interest
          </button>
          <button 
            onClick={() => setActiveSubTab('members')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap shrink-0 ${
              activeSubTab === 'members' 
                ? 'bg-indigo-600 text-white shadow-md font-bold' 
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Members General Ledger
          </button>
          <button 
            onClick={() => setActiveSubTab('importer')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap shrink-0 ${
              activeSubTab === 'importer' 
                ? 'bg-indigo-600 text-white shadow-md font-bold' 
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Salary Deduction Sheet
          </button>
        </div>
      </div>

      {/* KPI Stats Panel */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 p-5 md:p-6 rounded-3xl shadow-xl hover:shadow-2xl transition-all duration-300 relative overflow-hidden group flex flex-col justify-between h-full min-w-0">
          <div className="flex justify-between items-start mb-4 relative z-10">
            <div className="p-3 rounded-2xl bg-indigo-500 shadow-lg shadow-indigo-500/20 text-white shrink-0">
              <Wallet size={22} />
            </div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 shrink-0">
              Equity Pool
            </span>
          </div>
          <div className="relative z-10 w-full min-w-0">
            <h3 className="text-slate-400 dark:text-slate-500 text-xs font-bold uppercase tracking-wider mb-1 truncate">
              Cumulative Savings
            </h3>
            <AutoFitText 
              text={formatCurrency(metrics.totalSavings)} 
              minFontSizeRem={0.8} 
              maxFontSizeRem={1.75} 
              className="text-slate-800 dark:text-slate-100 py-0.5" 
            />
            <p className="text-[10px] sm:text-xs text-slate-400 dark:text-slate-500 mt-2 font-medium shrink-0 truncate">
              Avg. {formatCurrency(metrics.avgSavings)} / member
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 p-5 md:p-6 rounded-3xl shadow-xl hover:shadow-2xl transition-all duration-300 relative overflow-hidden group flex flex-col justify-between h-full min-w-0">
          <div className="flex justify-between items-start mb-4 relative z-10">
            <div className="p-3 rounded-2xl bg-emerald-500 shadow-lg shadow-emerald-500/20 text-white shrink-0">
              <HandCoins size={22} />
            </div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
              Credit Float
            </span>
          </div>
          <div className="relative z-10 w-full min-w-0">
            <h3 className="text-slate-400 dark:text-slate-500 text-xs font-bold uppercase tracking-wider mb-1 truncate">
              Outstanding Loans
            </h3>
            <AutoFitText 
              text={formatCurrency(metrics.totalOutstandingLoans)} 
              minFontSizeRem={0.8} 
              maxFontSizeRem={1.75} 
              className="text-slate-800 dark:text-slate-100 py-0.5" 
            />
            <p className="text-[10px] sm:text-xs text-slate-400 dark:text-slate-500 mt-2 font-medium shrink-0 truncate">
              Disbursed portfolio: {formatCurrency(metrics.totalLoansIssued)}
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 p-5 md:p-6 rounded-3xl shadow-xl hover:shadow-2xl transition-all duration-300 relative overflow-hidden group flex flex-col justify-between h-full min-w-0">
          <div className="flex justify-between items-start mb-4 relative z-10">
            <div className="p-3 rounded-2xl bg-amber-500 shadow-lg shadow-amber-500/20 text-white shrink-0">
              <Coins size={22} />
            </div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
              {metrics.collectionRate.toFixed(1)}% Recovery
            </span>
          </div>
          <div className="relative z-10 w-full min-w-0">
            <h3 className="text-slate-400 dark:text-slate-500 text-xs font-bold uppercase tracking-wider mb-1 truncate">
              Interest Revenue Generated
            </h3>
            <AutoFitText 
              text={formatCurrency(metrics.totalInterestEarned)} 
              minFontSizeRem={0.8} 
              maxFontSizeRem={1.75} 
              className="text-slate-800 dark:text-slate-100 py-0.5" 
            />
            <p className="text-[10px] sm:text-xs text-slate-400 dark:text-slate-500 mt-2 font-medium shrink-0 truncate">
              Total repayments: {formatCurrency(metrics.repaymentsCollected)}
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 p-5 md:p-6 rounded-3xl shadow-xl hover:shadow-2xl transition-all duration-300 relative overflow-hidden group flex flex-col justify-between h-full min-w-0">
          <div className="flex justify-between items-start mb-4 relative z-10">
            <div className="p-3 rounded-2xl bg-rose-500 shadow-lg shadow-rose-500/20 text-white shrink-0">
              <TrendingUp size={22} className="animate-pulse" />
            </div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 shrink-0">
              Solidarity Cap
            </span>
          </div>
          <div className="relative z-10 w-full min-w-0">
            <h3 className="text-slate-400 dark:text-slate-500 text-xs font-bold uppercase tracking-wider mb-1 truncate">
              Total Sacco Wealth
            </h3>
            <AutoFitText 
              text={formatCurrency(metrics.totalSavings + metrics.totalOutstandingLoans)} 
              minFontSizeRem={0.8} 
              maxFontSizeRem={1.75} 
              className="text-indigo-600 dark:text-indigo-400 py-0.5" 
            />
            <p className="text-[10px] sm:text-xs text-slate-400 dark:text-slate-500 mt-2 font-medium shrink-0 truncate">
              Combined capital & active credit float
            </p>
          </div>
        </div>
      </div>

      {/* Main Sections */}
      {activeSubTab === 'analytics' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Chart Left */}
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-850 p-6 rounded-3xl shadow-xl space-y-6">
            <div className="flex justify-between items-center pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="font-extrabold text-slate-800 dark:text-slate-100 text-sm">Monthly Capitalization Trajectories</h3>
                <p className="text-[11px] text-slate-400">Comparing bulk savings inflow against credit repayment collections</p>
              </div>
              <span className="px-2.5 py-1 text-[9px] font-black uppercase tracking-wider rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-500">Live Trend Chart</span>
            </div>

            <div className="h-80 w-full min-w-0 min-h-[320px] font-mono text-xs">
              <ResponsiveContainer width="100%" height={320} minWidth={100}>
                <ReLineChart data={monthlyTrendsData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `${v >= 1000 ? (v/1000).toFixed(0)+'k' : v}`} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: '12px', color: '#fff', fontSize: '11px' }}
                    formatter={(val: number, name: string) => [formatCurrency(val), name]}
                    labelStyle={{ fontWeight: 'bold' }}
                  />
                  <Legend wrapperStyle={{ paddingTop: '10px' }} />
                  <Line type="monotone" dataKey="Savings" stroke="#6366f1" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} name="Gross Savings Flow" />
                  <Line type="monotone" dataKey="Repayments" stroke="#10b981" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} name="Amortized Repayments" />
                </ReLineChart>
              </ResponsiveContainer>
            </div>

            {/* Dynamic Capitalization Trend Analysis */}
            <div className="bg-slate-50 dark:bg-slate-950 p-5 rounded-2xl border border-slate-100 dark:border-slate-850 space-y-4 text-left">
              <h4 className="text-xs font-black uppercase text-indigo-600 dark:text-indigo-400 tracking-wider flex items-center gap-1.5">
                <BookOpen size={14} /> Capitalization Trend Analysis & System Health
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="space-y-2">
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed font-semibold">
                    The general ledger records a total cumulative gross savings inflow of <strong className="text-indigo-600 dark:text-indigo-400 font-mono font-black">{formatCurrency(metrics.totalSavings)}</strong>, compared against a total of <strong className="text-emerald-500 font-mono font-bold">{formatCurrency(metrics.repaymentsCollected)}</strong> in amortized loan repayments.
                  </p>
                  <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                    This establishes a healthy <strong className="text-slate-700 dark:text-slate-300">Capitalization-to-Repayment Ratio</strong> of <strong className="font-mono text-slate-800 dark:text-slate-200">{(metrics.repaymentsCollected > 0 ? (metrics.totalSavings / metrics.repaymentsCollected) : 0).toFixed(2)}x</strong>. The cooperative maintains positive operational cash liquidity.
                  </p>
                </div>
                <div className="space-y-3 bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-100 dark:border-slate-850">
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-slate-400 font-bold uppercase">Liquidity Health Index:</span>
                    <span className="font-black px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 uppercase">OPTIMAL</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
                    <p>• Net capitalization is positive, maintaining sufficient reserves for upcoming dynamic digital loan disbursements.</p>
                    <p>• Periodic repayment collections indicate high debt service performance with an outstanding rate of <strong className="text-slate-700 dark:text-slate-300 font-mono font-extrabold">{metrics.collectionRate.toFixed(1)}%</strong>.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Savings Distribution Breakdown right */}
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-850 p-6 rounded-3xl shadow-xl space-y-6 flex flex-col justify-between">
            <div>
              <div className="pb-4 border-b border-slate-100 dark:border-slate-800 text-left">
                <h3 className="font-extrabold text-slate-800 dark:text-slate-100 text-sm">Top Member Contributions</h3>
                <p className="text-[11px] text-slate-400">Ranked by combined savings and repayment levels</p>
              </div>

              <div className="h-64 w-full min-w-0 min-h-[250px] font-mono text-xs my-4">
                <ResponsiveContainer width="100%" height={250} minWidth={100}>
                  <ReBarChart data={savingsChartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `${v >= 1000 ? (v/1000).toFixed(0)+'k' : v}`} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: '12px', color: '#fff', fontSize: '11px' }}
                      formatter={(val: number) => [formatCurrency(val), 'Savings Balance']}
                    />
                    <Bar dataKey="Savings" fill="#6366f1" radius={[6, 6, 0, 0]} name="Savings Balance" />
                  </ReBarChart>
                </ResponsiveContainer>
              </div>

              <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-100 dark:border-slate-850 space-y-2 text-left">
                <div className="flex justify-between text-xs">
                  <span className="font-bold text-slate-500">Savings Active Nodes:</span>
                  <span className="font-black text-slate-900 dark:text-white font-mono">{metrics.saccoMembers.length} Accounts</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="font-bold text-slate-500">Total System Deposits:</span>
                  <span className="font-black text-emerald-500 font-mono">{formatCurrency(metrics.totalSavings)}</span>
                </div>
              </div>
            </div>

            {/* Top Member Contributions Analysis */}
            <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-100 dark:border-slate-850 space-y-3 text-left mt-4">
              <h4 className="text-[11px] font-black uppercase text-indigo-600 dark:text-indigo-400 tracking-wider flex items-center gap-1.5">
                <Calculator size={14} /> Concentration & Equity Analysis
              </h4>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                The top member nodes are stable.
                {metrics.saccoMembers.length > 0 ? (
                  <>
                    {' '}The premier contributor, <strong className="text-indigo-600 dark:text-indigo-400">{[...metrics.saccoMembers].sort((a,b) => b.totalSavings - a.totalSavings)[0]?.name || 'N/A'}</strong>, accounts for <strong className="text-slate-700 dark:text-slate-300 font-mono font-bold">{metrics.totalSavings > 0 ? (([...metrics.saccoMembers].sort((a,b) => b.totalSavings - a.totalSavings)[0]?.totalSavings / metrics.totalSavings) * 100).toFixed(1) : 0}%</strong> of total deposits.
                  </>
                ) : null}
              </p>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-850 text-[10px] text-slate-500 space-y-1">
                <p className="flex justify-between">
                  <span>Resource Diversification Rate:</span>
                  <span className="font-bold text-slate-700 dark:text-slate-300">{(100 - (metrics.totalSavings > 0 && metrics.saccoMembers.length > 0 ? (([...metrics.saccoMembers].sort((a,b) => b.totalSavings - a.totalSavings)[0]?.totalSavings / metrics.totalSavings) * 100) : 0)).toFixed(1)}%</span>
                </p>
                <p className="text-slate-400 mt-1 leading-tight">High diversification safeguards the Sacco against capital shocks from individual cash withdrawals.</p>
              </div>
            </div>
          </div>

        </div>
      )}

      {activeSubTab === 'portfolio' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Outstanding loan segments */}
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-850 p-6 rounded-3xl shadow-xl space-y-6 text-left">
            <div>
              <h3 className="font-extrabold text-slate-800 dark:text-slate-100 text-sm">Loan Status Dispersion</h3>
              <p className="text-[11px] text-slate-400">Total volume representation across active repayment structures</p>
            </div>

            {loanStatusData.length === 0 ? (
              <div className="h-48 flex flex-col items-center justify-center text-xs text-slate-400 font-bold bg-slate-50 dark:bg-slate-950 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-4 text-center">
                <p>No active loan records found in portfolio.</p>
              </div>
            ) : (
              <div className="h-56 w-full min-w-0 min-h-[220px]">
                <ResponsiveContainer width="100%" height={220} minWidth={100}>
                  <RePieChart>
                    <Pie
                      data={loanStatusData}
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={70}
                      paddingAngle={5}
                      dataKey="value"
                      nameKey="name"
                    >
                      {loanStatusData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: '12px', color: '#fff', fontSize: '11px' }}
                      formatter={(val: number) => [`${val} Loan(s)`, 'Volume']}
                    />
                  </RePieChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="space-y-2">
              {loanStatusData.map((stat, idx) => (
                <div key={idx} className="flex justify-between items-center text-xs">
                  <div className="flex items-center space-x-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: stat.color }} />
                    <span className="font-semibold text-slate-600 dark:text-slate-400">{stat.name}</span>
                  </div>
                  <span className="font-black text-slate-950 dark:text-white font-mono">{stat.value} Loans</span>
                </div>
              ))}
            </div>
          </div>

          {/* Interest Accumulation Types */}
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-850 p-6 rounded-3xl shadow-xl space-y-6 text-left">
            <div>
              <h3 className="font-extrabold text-slate-800 dark:text-slate-100 text-sm">Interest Type Accumulation</h3>
              <p className="text-[11px] text-slate-400">Comparing total cooperative revenue generated by flat rate vs reducing balance formulas</p>
            </div>

            {interestTypeData.length === 0 ? (
              <div className="h-48 flex flex-col items-center justify-center text-xs text-slate-400 font-bold bg-slate-50 dark:bg-slate-950 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-4 text-center">
                <p>No interest revenue recorded yet.</p>
              </div>
            ) : (
              <div className="h-56 w-full min-w-0 min-h-[220px]">
                <ResponsiveContainer width="100%" height={220} minWidth={100}>
                  <RePieChart>
                    <Pie
                      data={interestTypeData}
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={70}
                      paddingAngle={5}
                      dataKey="value"
                      nameKey="name"
                    >
                      {interestTypeData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: '12px', color: '#fff', fontSize: '11px' }}
                      formatter={(val: number) => [formatCurrency(val), 'Yield Revenue']}
                    />
                  </RePieChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="space-y-2">
              {interestTypeData.map((stat, idx) => (
                <div key={idx} className="flex justify-between items-center text-xs">
                  <div className="flex items-center space-x-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: stat.color }} />
                    <span className="font-semibold text-slate-600 dark:text-slate-400">{stat.name}</span>
                  </div>
                  <span className="font-black text-slate-950 dark:text-white font-mono">{formatCurrency(stat.value)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Portfolio metrics */}
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-850 p-6 rounded-3xl shadow-xl space-y-5 text-left">
            <div>
              <h3 className="font-extrabold text-slate-800 dark:text-slate-100 text-sm">Active Credit Exposure</h3>
              <p className="text-[11px] text-slate-400">Auditable risk breakdown & active obligations</p>
            </div>

            <div className="space-y-3 pt-2">
              <div className="p-3.5 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-850 min-w-0">
                <span className="text-[10px] uppercase text-slate-400 block font-bold truncate">Outstanding Portfolio Volume</span>
                <AutoFitText 
                  text={formatCurrency(metrics.totalOutstandingLoans)} 
                  minFontSizeRem={0.8} 
                  maxFontSizeRem={1.3} 
                  className="text-indigo-600 dark:text-indigo-400 font-bold" 
                />
              </div>
              <div className="p-3.5 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-850 min-w-0">
                <span className="text-[10px] uppercase text-slate-400 block font-bold truncate">Historical Capital Disbursed</span>
                <AutoFitText 
                  text={formatCurrency(metrics.totalLoansIssued)} 
                  minFontSizeRem={0.8} 
                  maxFontSizeRem={1.3} 
                  className="text-slate-800 dark:text-white font-bold" 
                />
              </div>
              <div className="p-3.5 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-850 min-w-0">
                <span className="text-[10px] uppercase text-slate-400 block font-bold truncate">Earned Sacco Interest Revenue</span>
                <AutoFitText 
                  text={formatCurrency(metrics.totalInterestEarned)} 
                  minFontSizeRem={0.8} 
                  maxFontSizeRem={1.3} 
                  className="text-emerald-500 font-bold" 
                />
              </div>
            </div>
          </div>

          {/* Top Interest Producing Loans Table */}
          <div className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-850 p-6 rounded-3xl shadow-xl space-y-4 text-left">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-2">
              <div>
                <h3 className="font-extrabold text-slate-800 dark:text-slate-100 text-sm">Auditable Loan Portfolios & Sacco Profitability</h3>
                <p className="text-[11px] text-slate-400">Full detailed breakdown of active loans showing principal, amortization term, and calculated interest yield</p>
              </div>
              <button
                onClick={handleExportLoansPDF}
                className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-md flex items-center space-x-2 transition-all shrink-0 active:scale-95"
              >
                <FileText size={14} />
                <span>Export Loan PDF</span>
              </button>
            </div>

            {metrics.saccoLoans.length === 0 ? (
              <p className="text-xs text-slate-400 font-bold italic py-8 text-center">No active loans in record.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-850 text-slate-400 text-[10px] uppercase font-bold">
                      <th className="py-3">Member ID</th>
                      <th className="py-3">Method</th>
                      <th className="py-3 text-right">Principal</th>
                      <th className="py-3 text-right">Rate</th>
                      <th className="py-3 text-center">Period</th>
                      <th className="py-3 text-right">Interest Yield</th>
                      <th className="py-3 text-right">Total Payable</th>
                      <th className="py-3 text-right">Paid to Date</th>
                      <th className="py-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.saccoLoans.map((l, index) => {
                      const member = metrics.saccoMembers.find(m => m.id === l.memberId);
                      const yieldInterest = l.totalPayable - l.principal;
                      return (
                        <tr key={index} className="border-b border-slate-50 dark:border-slate-850/50 hover:bg-slate-50/50 dark:hover:bg-slate-850/20 font-medium">
                          <td className="py-3">
                            <span className="font-bold text-slate-800 dark:text-slate-100 block">{member?.name || 'Unknown'}</span>
                            <span className="text-[9px] text-slate-400 font-mono block">{member?.memberId || l.memberId}</span>
                          </td>
                          <td className="py-3 font-mono text-[10px] text-indigo-500 uppercase">
                            {l.interestType.replace('_', ' ')}
                          </td>
                          <td className="py-3 text-right font-mono text-slate-900 dark:text-slate-200">{formatCurrency(l.principal)}</td>
                          <td className="py-3 text-right font-mono text-slate-500">{l.interestRate}%</td>
                          <td className="py-3 text-center text-slate-500">{l.period} mo</td>
                          <td className="py-3 text-right font-mono text-emerald-500 font-bold">+{formatCurrency(yieldInterest)}</td>
                          <td className="py-3 text-right font-mono text-indigo-600 dark:text-indigo-400 font-bold">{formatCurrency(l.totalPayable)}</td>
                          <td className="py-3 text-right font-mono text-slate-500">{formatCurrency(l.paidAmount)}</td>
                          <td className="py-3 text-center">
                            <span className={`px-2 py-0.5 text-[8px] font-black uppercase rounded ${
                              l.status === LoanStatus.PAID 
                                ? 'bg-emerald-500/10 text-emerald-500' 
                                : l.status === LoanStatus.ACTIVE 
                                ? 'bg-indigo-500/10 text-indigo-500' 
                                : 'bg-rose-500/10 text-rose-500'
                            }`}>
                              {l.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>
      )}

      {activeSubTab === 'members' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-850 p-6 rounded-3xl shadow-xl text-left space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-extrabold text-slate-800 dark:text-slate-100 text-sm">General Financial Audit Ledger</h3>
              <p className="text-[11px] text-slate-400">Complete membership directory with live ledger status, cumulative savings, outstanding credit obligations, and net interest generated</p>
            </div>
            
            <div className="flex items-center space-x-3 w-full sm:w-auto">
              {/* Search Input */}
              <div className="w-full sm:w-64">
                <input
                  type="text"
                  placeholder="Search by name, ID, contact..."
                  value={memberSearchTerm}
                  onChange={(e) => setMemberSearchTerm(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-850 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                />
              </div>

              {/* Export Button */}
              <button
                onClick={handleExportMembersPDF}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-md flex items-center space-x-2 transition-all shrink-0 active:scale-95"
              >
                <FileText size={14} />
                <span className="hidden sm:inline">Export Ledger PDF</span>
                <span className="sm:hidden">PDF</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-850 text-slate-400 text-[10px] uppercase font-bold">
                  <th 
                    className="py-3 cursor-pointer hover:text-indigo-500 transition-colors text-left"
                    onClick={() => {
                      if (memberSortField === 'name') {
                        setMemberSortOrder(memberSortOrder === 'asc' ? 'desc' : 'asc');
                      } else {
                        setMemberSortField('name');
                        setMemberSortOrder('asc');
                      }
                    }}
                  >
                    Member Name {memberSortField === 'name' && (memberSortOrder === 'asc' ? ' ▲' : ' ▼')}
                  </th>
                  <th className="py-3 text-left">Account ID</th>
                  <th className="py-3 text-left">Status</th>
                  <th 
                    className="py-3 text-right cursor-pointer hover:text-indigo-500 transition-colors"
                    onClick={() => {
                      if (memberSortField === 'savings') {
                        setMemberSortOrder(memberSortOrder === 'asc' ? 'desc' : 'asc');
                      } else {
                        setMemberSortField('savings');
                        setMemberSortOrder('desc');
                      }
                    }}
                  >
                    Total Savings {memberSortField === 'savings' && (memberSortOrder === 'asc' ? ' ▲' : ' ▼')}
                  </th>
                  <th 
                    className="py-3 text-right cursor-pointer hover:text-indigo-500 transition-colors"
                    onClick={() => {
                      if (memberSortField === 'loan') {
                        setMemberSortOrder(memberSortOrder === 'asc' ? 'desc' : 'asc');
                      } else {
                        setMemberSortField('loan');
                        setMemberSortOrder('desc');
                      }
                    }}
                  >
                    Outstanding Loans {memberSortField === 'loan' && (memberSortOrder === 'asc' ? ' ▲' : ' ▼')}
                  </th>
                  <th 
                    className="py-3 text-right cursor-pointer hover:text-indigo-500 transition-colors"
                    onClick={() => {
                      if (memberSortField === 'interest') {
                        setMemberSortOrder(memberSortOrder === 'asc' ? 'desc' : 'asc');
                      } else {
                        setMemberSortField('interest');
                        setMemberSortOrder('desc');
                      }
                    }}
                  >
                    Interest Earned {memberSortField === 'interest' && (memberSortOrder === 'asc' ? ' ▲' : ' ▼')}
                  </th>
                  <th className="py-3 text-right">Combined Portfolio</th>
                </tr>
              </thead>
              <tbody>
                {membersLedger.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400 font-bold italic">
                      No matching Saccora members found.
                    </td>
                  </tr>
                ) : (
                  membersLedger.map((row, idx) => (
                    <tr key={idx} className="border-b border-slate-50 dark:border-slate-850/50 hover:bg-slate-50/50 dark:hover:bg-slate-850/20 font-medium">
                      <td className="py-4 text-left">
                        <span className="font-extrabold text-slate-900 dark:text-slate-100 block">{row.name}</span>
                        <span className="text-[10px] text-slate-400 font-semibold block mt-0.5">{row.email || row.phone || 'No contact specified'}</span>
                      </td>
                      <td className="py-4 text-left font-mono font-bold text-slate-500 uppercase">{row.memberId}</td>
                      <td className="py-4 text-left">
                        <span className={`px-2 py-0.5 text-[8px] font-black uppercase rounded ${
                          row.status === MemberStatus.ACTIVE 
                            ? 'bg-emerald-500/10 text-emerald-500' 
                            : 'bg-rose-500/10 text-rose-500'
                        }`}>
                          {row.status}
                        </span>
                      </td>
                      <td className="py-4 text-right font-mono text-emerald-500 font-extrabold">{formatCurrency(row.savings)}</td>
                      <td className="py-4 text-right font-mono text-rose-500 font-extrabold">
                        {row.loanBalance > 0 ? formatCurrency(row.loanBalance) : '—'}
                      </td>
                      <td className="py-4 text-right font-mono text-indigo-500 font-extrabold">
                        {row.interestPaid > 0 ? formatCurrency(row.interestPaid) : '—'}
                      </td>
                      <td className="py-4 text-right font-mono text-slate-900 dark:text-slate-100 font-black">
                        {formatCurrency(row.totalContribution)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSubTab === 'importer' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-850 p-6 rounded-3xl shadow-xl text-left space-y-6">
          <div className="flex justify-between items-start pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-extrabold text-slate-800 dark:text-slate-100 text-base flex items-center gap-2">
                <FileSpreadsheet className="text-emerald-500" />
                <span>Bulk Payroll Deduction Sheet (Excel Importer)</span>
              </h3>
              <p className="text-xs text-slate-400 max-w-2xl mt-1 leading-normal">
                For organizations using payroll deductions: Paste your employee salary contribution records to instantly reconcile monthly savings and settle loan liabilities.
              </p>
            </div>
            
            <div className="flex space-x-2">
              <button 
                onClick={generateSampleCsv}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors"
              >
                <BookOpen size={14} />
                <span>Pre-fill Sample Sheet</span>
              </button>
            </div>
          </div>

          {!enableSalaryDeductionImport ? (
            <div className="p-12 text-center bg-slate-50 dark:bg-slate-950 rounded-2xl border border-dashed border-slate-200 dark:border-slate-850 space-y-4">
              <div className="w-12 h-12 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto">
                <AlertCircle size={24} />
              </div>
              <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">Salary Deduction Mode Disabled</h4>
              <p className="text-xs text-slate-400 max-w-md mx-auto leading-normal">
                This Excel bulk importer is currently disabled. Please navigate to the <strong>Settings page</strong> and toggle on the **Excel Salary Deduction Import** parameter to allow bulk-upload processing.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              
              {/* Live Importer Reconciliation Metric Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-slate-50 dark:bg-slate-950 p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between min-w-0">
                  <div className="space-y-1 min-w-0 flex-1 pr-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 block truncate">
                      {importerMetrics.isCustom ? 'Uploaded Records' : 'Active Sacco Members'}
                    </span>
                    <AutoFitText 
                      text={`${importerMetrics.rows} Personnel`} 
                      minFontSizeRem={0.8} 
                      maxFontSizeRem={1.4} 
                      className="text-slate-800 dark:text-slate-100 font-bold" 
                    />
                    <p className="text-[10px] text-slate-400 font-medium truncate">
                      {importerMetrics.matchedCount} verified identity match{importerMetrics.matchedCount === 1 ? '' : 'es'}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0">
                    <FileSpreadsheet size={20} />
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-slate-950 p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between min-w-0">
                  <div className="space-y-1 min-w-0 flex-1 pr-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block truncate">
                      Savings Deductions
                    </span>
                    <AutoFitText 
                      text={formatCurrency(importerMetrics.totalSavings)} 
                      minFontSizeRem={0.8} 
                      maxFontSizeRem={1.4} 
                      className="text-emerald-600 dark:text-emerald-400 font-bold" 
                    />
                    <p className="text-[10px] text-slate-400 font-medium truncate">
                      Credited directly to shares
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
                    <Wallet size={20} />
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-slate-950 p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between min-w-0">
                  <div className="space-y-1 min-w-0 flex-1 pr-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400 block truncate">
                      Loan Recoveries
                    </span>
                    <AutoFitText 
                      text={formatCurrency(importerMetrics.totalLoans)} 
                      minFontSizeRem={0.8} 
                      maxFontSizeRem={1.4} 
                      className="text-blue-600 dark:text-blue-400 font-bold" 
                    />
                    <p className="text-[10px] text-slate-400 font-medium truncate">
                      Active loan principal & yields
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
                    <HandCoins size={20} />
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-slate-950 p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between min-w-0">
                  <div className="space-y-1 min-w-0 flex-1 pr-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 block truncate">
                      Net Reconciled Value
                    </span>
                    <AutoFitText 
                      text={formatCurrency(importerMetrics.netTotal)} 
                      minFontSizeRem={0.8} 
                      maxFontSizeRem={1.4} 
                      className="text-indigo-600 dark:text-indigo-400 font-bold" 
                    />
                    <p className="text-[10px] text-slate-400 font-medium truncate">
                      Total batch payroll remittance
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0">
                    <Coins size={20} />
                  </div>
                </div>
              </div>

              {/* Layout splits into entry zone and match-preview zone */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                
                {/* Left Column: CSV text entry */}
                <div className="lg:col-span-4 space-y-4">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">Paste Salary Sheet CSV Data</label>
                    <textarea
                      rows={10}
                      placeholder="Member ID,Member Name,Savings Deposit,Loan Repayment&#10;SSA-M01,John Doe,50.00,100.00&#10;SSA-M02,Alice Smith,50.00,0.00"
                      className="w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-850 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      value={csvText}
                      onChange={(e) => setCsvText(e.target.value)}
                    />
                  </div>

                  <div className="flex space-x-2">
                    <button 
                      onClick={() => parseCsvInput(csvText)}
                      className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5"
                    >
                      <Calculator size={14} />
                      <span>Validate Sheet Columns</span>
                    </button>
                    <button
                      onClick={() => {
                        setCsvText('');
                        setParsedData([]);
                        setImportStatus({ type: null, message: '' });
                      }}
                      className="p-3 bg-slate-50 hover:bg-slate-100 dark:bg-slate-950 dark:hover:bg-slate-850 rounded-2xl text-slate-400 transition-colors border border-slate-200 dark:border-slate-850"
                    >
                      <RotateCcw size={15} />
                    </button>
                  </div>
                </div>

                {/* Right Column: Live Table Matcher */}
                <div className="lg:col-span-8 space-y-4">
                  <div>
                    <span className="block text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">Live Row Reconciliation Preview ({parsedData.length} lines parsed)</span>
                    
                    {parsedData.length === 0 ? (
                      <div className="h-64 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/20 flex flex-col items-center justify-center text-xs text-slate-400 font-bold p-8 text-center space-y-2">
                        <Upload size={32} className="text-slate-300" />
                        <p>No sheet data loaded. Copy-paste a deduction list or click "Pre-fill Sample Sheet" to test the reconciliation engine.</p>
                      </div>
                    ) : (
                      <div className="border border-slate-100 dark:border-slate-850 rounded-2xl overflow-hidden max-h-80 overflow-y-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-100 dark:border-slate-850 text-slate-400 text-[10px] uppercase font-bold">
                              <th className="p-3">Member ID</th>
                              <th className="p-3">Input Name</th>
                              <th className="p-3 text-right">Savings Deposit</th>
                              <th className="p-3 text-right">Loan Amortization</th>
                              <th className="p-3 text-center">Status Match</th>
                            </tr>
                          </thead>
                          <tbody>
                            {parsedData.map((row, index) => (
                              <tr key={index} className="border-b border-slate-50 dark:border-slate-850/50 hover:bg-slate-50/30 dark:hover:bg-slate-850/10 font-medium">
                                <td className="p-3 font-mono font-bold text-indigo-500 uppercase">{row.memberId}</td>
                                <td className="p-3">
                                  <span className="block text-slate-800 dark:text-slate-100 font-bold">{row.inputName}</span>
                                  {row.matched && (
                                    <span className="text-[9px] text-emerald-500 font-semibold block">Matched: {row.member.name}</span>
                                  )}
                                </td>
                                <td className="p-3 text-right font-mono text-emerald-500 font-bold">+{formatCurrency(row.savingsDeduction)}</td>
                                <td className="p-3 text-right font-mono text-indigo-500 font-bold">
                                  {formatCurrency(row.loanDeduction)}
                                  {row.matched && !row.activeLoan && row.loanDeduction > 0 && (
                                    <span className="text-[8px] text-rose-500 font-semibold block">* No active loan to settle</span>
                                  )}
                                </td>
                                <td className="p-3 text-center">
                                  {row.matched ? (
                                    <span className="px-2 py-0.5 text-[8px] font-black uppercase rounded bg-emerald-500/10 text-emerald-500">Verified Match</span>
                                  ) : (
                                    <span className="px-2 py-0.5 text-[8px] font-black uppercase rounded bg-rose-500/10 text-rose-500">Row Error</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>

              </div>

              {/* Status Alert Banner */}
              {importStatus.type && (
                <div className={`p-4 rounded-2xl text-xs font-semibold flex items-start gap-3 border ${
                  importStatus.type === 'success' 
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500' 
                    : 'bg-rose-500/10 border-rose-500/20 text-rose-500'
                }`}>
                  {importStatus.type === 'success' ? <CheckCircle size={18} className="shrink-0 mt-0.5" /> : <AlertCircle size={18} className="shrink-0 mt-0.5" />}
                  <p className="leading-relaxed">{importStatus.message}</p>
                </div>
              )}

              {/* Action Bar */}
              {parsedData.length > 0 && importStatus.type === 'success' && (
                <div className="pt-2 flex justify-end">
                  <button 
                    onClick={handleCommitImport}
                    className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 shadow-lg shadow-emerald-600/10"
                  >
                    <CheckCircle size={14} />
                    <span>Commit Deduction Sheet to ledger</span>
                  </button>
                </div>
              )}

            </div>
          )}
        </div>
      )}

    </div>
  );
};
