import React, { useState, useMemo } from 'react';
import { 
  History, 
  Search, 
  Download, 
  Filter, 
  X, 
  Calendar, 
  Clock, 
  AlertCircle, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Printer, 
  Copy, 
  FileText, 
  Check, 
  TrendingUp, 
  Wallet, 
  Coins, 
  HandCoins, 
  ShieldCheck,
  Receipt,
  FileSpreadsheet
} from 'lucide-react';
import { TransactionRecord, Member, TransactionType } from '../types';
import { StorageService } from '../services/storage';
import { PDFGeneratorService } from '../services/pdfGenerator';

interface TransactionHistoryProps {
  transactions: TransactionRecord[];
  members: Member[];
}

const TransactionHistory: React.FC<TransactionHistoryProps> = ({ transactions, members }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<TransactionRecord | null>(null);
  const [copiedTxId, setCopiedTxId] = useState<string | null>(null);

  const getMemberName = (id: string) => members.find(m => m.id === id)?.name || 'Unknown';
  const getMemberCode = (id: string) => members.find(m => m.id === id)?.memberId || '—';

  // Format currencies
  const formatter = {
    format: (val: number) => StorageService.formatCurrency(val)
  };

  // Filter transaction records
  const filtered = useMemo(() => {
    return transactions.filter(t => {
      const memberName = getMemberName(t.memberId);
      const memberCode = getMemberCode(t.memberId);
      const matchesSearch = t.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        memberName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        memberCode.toLowerCase().includes(searchTerm.toLowerCase());
      
      const tDate = new Date(t.date).toISOString().split('T')[0];
      const matchesStartDate = !startDate || tDate >= startDate;
      const matchesEndDate = !endDate || tDate <= endDate;
      
      const matchesType = typeFilter === 'ALL' || t.type === typeFilter;

      return matchesSearch && matchesStartDate && matchesEndDate && matchesType;
    }).sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [transactions, searchTerm, startDate, endDate, typeFilter, members]);

  // Financial aggregates
  const ledgerMetrics = useMemo(() => {
    let totalInflows = 0;   // Savings, repayments, fines
    let totalOutflows = 0;  // Disbursements, withdrawals
    let totalSavings = 0;
    let totalRepayments = 0;
    let totalDisbursed = 0;

    transactions.forEach(t => {
      if (t.type === TransactionType.SAVINGS) {
        totalInflows += t.amount;
        totalSavings += t.amount;
      } else if (t.type === TransactionType.LOAN_REPAYMENT) {
        totalInflows += t.amount;
        totalRepayments += t.amount;
      } else if (t.type === TransactionType.FINE) {
        totalInflows += t.amount;
      } else if (t.type === TransactionType.LOAN_DISBURSEMENT) {
        totalOutflows += t.amount;
        totalDisbursed += t.amount;
      } else if (t.type === TransactionType.WITHDRAWAL) {
        totalOutflows += t.amount;
      }
    });

    return { totalInflows, totalOutflows, totalSavings, totalRepayments, totalDisbursed };
  }, [transactions]);

  const clearFilters = () => {
    setStartDate('');
    setEndDate('');
    setSearchTerm('');
    setTypeFilter('ALL');
  };

  const setQuickFilter = (type: 'today' | 'month' | 'year') => {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    
    if (type === 'today') {
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (type === 'month') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
      setStartDate(firstDay);
      setEndDate(todayStr);
    } else if (type === 'year') {
      const firstDay = new Date(now.getFullYear(), 0, 1).toISOString().split('T')[0];
      setStartDate(firstDay);
      setEndDate(todayStr);
    }
  };

  const handleCopyId = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedTxId(id);
    setTimeout(() => setCopiedTxId(null), 2000);
  };

  const handlePrintReceipt = () => {
    window.print();
  };

  const hasActiveFilters = searchTerm || startDate || endDate || typeFilter !== 'ALL';

  return (
    <div className="space-y-8 animate-in fade-in duration-500 print:bg-white print:p-0">
      
      {/* Page Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 p-8 rounded-3xl border border-slate-700/50 shadow-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative overflow-hidden text-white print:hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>
        
        <div className="space-y-2">
          <div className="flex items-center space-x-2 text-indigo-400 font-bold uppercase tracking-widest text-xs">
            <History size={16} />
            <span>Audit Trail & General Ledger</span>
          </div>
          <h1 className="text-3xl font-black tracking-tight">Financial Ledger</h1>
          <p className="text-slate-300 max-w-xl text-sm leading-relaxed">
            Verify transactions, analyze collective cooperative capital flows, and generate instant, verifiable digital receipts for member audits.
          </p>
        </div>

        {/* Quick CSV Export */}
        <button 
          onClick={() => {
            const headers = ['Transaction ID', 'Date', 'Member Name', 'Member Code', 'Type', 'Description', 'Amount'];
            const rows = filtered.map(t => [
              t.id,
              new Date(t.date).toISOString(),
              getMemberName(t.memberId),
              getMemberCode(t.memberId),
              t.type,
              t.description,
              t.amount
            ]);
            const csvContent = "data:text/csv;charset=utf-8," 
              + [headers.join(','), ...rows.map(e => e.map(val => `"${val}"`).join(","))].join("\n");
            const encodedUri = encodeURI(csvContent);
            const link = document.createElement("a");
            link.setAttribute("href", encodedUri);
            link.setAttribute("download", `Saccora_Ledger_${new Date().toISOString().split('T')[0]}.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
          }}
          className="bg-slate-800/80 hover:bg-slate-700 border border-slate-700 hover:border-slate-600 text-white font-extrabold px-6 py-3 rounded-2xl shadow-lg transition-transform hover:scale-[1.01] flex items-center space-x-2 text-xs uppercase tracking-wider shrink-0"
        >
          <FileSpreadsheet size={16} className="text-indigo-400" />
          <span>Export General Ledger</span>
        </button>
      </div>

      {/* Analytical Dashboard Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 print:hidden">
        {/* Collective Inflows */}
        <div className="bg-gradient-to-br from-emerald-500/5 to-teal-500/5 dark:from-emerald-950/20 dark:to-teal-950/10 border border-emerald-500/10 dark:border-emerald-900/30 p-6 rounded-2xl shadow-lg relative overflow-hidden">
          <div className="absolute top-4 right-4 bg-emerald-500/10 p-2.5 rounded-xl text-emerald-500">
            <ArrowUpRight size={20} />
          </div>
          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest block mb-1">Total Cooperative Inflows</span>
          <p className="text-xs sm:text-sm md:text-base lg:text-lg font-mono font-black text-slate-800 dark:text-slate-100 whitespace-nowrap overflow-x-auto scrollbar-none">{formatter.format(ledgerMetrics.totalInflows)}</p>
          <div className="flex gap-4 mt-3 text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
            <span>Savings: <span className="text-emerald-500 font-bold">{formatter.format(ledgerMetrics.totalSavings)}</span></span>
            <span>Repayments: <span className="text-indigo-500 font-bold">{formatter.format(ledgerMetrics.totalRepayments)}</span></span>
          </div>
        </div>

        {/* Collective Outflows */}
        <div className="bg-gradient-to-br from-rose-500/5 to-amber-500/5 dark:from-rose-950/20 dark:to-amber-950/10 border border-rose-500/10 dark:border-rose-900/30 p-6 rounded-2xl shadow-lg relative overflow-hidden">
          <div className="absolute top-4 right-4 bg-rose-500/10 p-2.5 rounded-xl text-rose-500">
            <ArrowDownLeft size={20} />
          </div>
          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest block mb-1">Total Cooperative Outflows</span>
          <p className="text-xs sm:text-sm md:text-base lg:text-lg font-mono font-black text-slate-800 dark:text-slate-100 whitespace-nowrap overflow-x-auto scrollbar-none">{formatter.format(ledgerMetrics.totalOutflows)}</p>
          <div className="flex gap-4 mt-3 text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
            <span>Disbursed: <span className="text-rose-500 font-bold">{formatter.format(ledgerMetrics.totalDisbursed)}</span></span>
          </div>
        </div>

        {/* Cash Reserve Ratio */}
        <div className="bg-gradient-to-br from-indigo-500/5 to-purple-500/5 dark:from-indigo-950/20 dark:to-purple-950/10 border border-indigo-500/10 dark:border-indigo-900/30 p-6 rounded-2xl shadow-lg relative overflow-hidden">
          <div className="absolute top-4 right-4 bg-indigo-500/10 p-2.5 rounded-xl text-indigo-500">
            <Wallet size={20} />
          </div>
          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest block mb-1">Net Liquid Reserves</span>
          <p className="text-xs sm:text-sm md:text-base lg:text-lg font-mono font-black text-slate-800 dark:text-slate-100 whitespace-nowrap overflow-x-auto scrollbar-none">
            {formatter.format(ledgerMetrics.totalInflows - ledgerMetrics.totalOutflows)}
          </p>
          <p className="text-[10px] text-indigo-500 font-bold mt-3">
            Inflow coverage: {(ledgerMetrics.totalOutflows > 0 ? (ledgerMetrics.totalInflows / ledgerMetrics.totalOutflows) : 1).toFixed(1)}x outflows
          </p>
        </div>
      </div>

      {/* Main Ledger Section */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-xl overflow-hidden print:border-0 print:shadow-none">
        
        {/* Filter Area */}
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/55 dark:bg-slate-800/20 print:hidden">
          <div className="flex flex-col md:flex-row items-center gap-4">
            {/* Search Box */}
            <div className="relative flex-1 w-full">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" size={18} />
              <input
                type="text"
                placeholder="Search by member, ID (e.g. CF2026), or reference description..."
                className="w-full pl-11 pr-4 py-3 bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs font-semibold"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            {/* Quick Type Filter Selector */}
            <div className="flex items-center gap-2 w-full md:w-auto">
              <select
                className="px-3.5 py-3 bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white text-xs font-bold rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value="ALL">All Categories</option>
                <option value="SAVINGS">Savings</option>
                <option value="LOAN_DISBURSEMENT">Disbursements</option>
                <option value="LOAN_REPAYMENT">Repayments</option>
                <option value="FINE">Fines</option>
                <option value="WITHDRAWAL">Withdrawals</option>
              </select>

              <button 
                onClick={() => setShowFilters(!showFilters)}
                className={`flex items-center gap-2 px-4 py-3 border rounded-xl text-xs font-bold transition-colors ${
                  showFilters || startDate || endDate 
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-900/20 dark:border-indigo-800 dark:text-indigo-400' 
                    : 'bg-white dark:bg-slate-850 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-500'
                }`}
              >
                <Filter size={15} />
                <span>Filters {(startDate || endDate) && "•"}</span>
              </button>

              {hasActiveFilters && (
                <button 
                  onClick={clearFilters}
                  className="p-2.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/20 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-xl transition-colors"
                  title="Reset Filter"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>

          {/* Date Picker Drawer */}
          {showFilters && (
            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800/80 animate-in slide-in-from-top duration-200 space-y-4">
              <div className="flex flex-col md:flex-row md:items-end gap-6">
                
                {/* Date Bounds */}
                <div className="flex items-center gap-3 w-full md:w-auto">
                  <div className="flex flex-col gap-1 w-full">
                    <label className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Ledger Lower Bound (From)</label>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={13} />
                      <input 
                        type="date" 
                        className="pl-9 pr-3 py-2.5 bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 w-full"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 w-full">
                    <label className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Ledger Upper Bound (To)</label>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={13} />
                      <input 
                        type="date" 
                        className="pl-9 pr-3 py-2.5 bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 w-full"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
                
                {/* Quick Date Selectors */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Cycle Presets</label>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => setQuickFilter('today')}
                      className="px-3.5 py-2 text-[10px] font-black uppercase tracking-wider rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-indigo-600 hover:text-white transition-all flex items-center gap-1.5"
                    >
                      <Clock size={12} />
                      Today
                    </button>
                    <button 
                      onClick={() => setQuickFilter('month')}
                      className="px-3.5 py-2 text-[10px] font-black uppercase tracking-wider rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-indigo-600 hover:text-white transition-all"
                    >
                      This Month
                    </button>
                    <button 
                      onClick={() => setQuickFilter('year')}
                      className="px-3.5 py-2 text-[10px] font-black uppercase tracking-wider rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-indigo-600 hover:text-white transition-all"
                    >
                      This Year
                    </button>
                  </div>
                </div>
              </div>
              
              <div className="flex items-center justify-between text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                <span>Displaying {filtered.length} matching of {transactions.length} total ledgers</span>
              </div>
            </div>
          )}
        </div>

        {/* Ledger Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 text-[10px] font-black uppercase tracking-widest border-b border-slate-100 dark:border-slate-800">
                <th className="px-6 py-4">Transaction Details</th>
                <th className="px-6 py-4">Member Name</th>
                <th className="px-6 py-4">Category</th>
                <th className="px-6 py-4">Schedule/Due</th>
                <th className="px-6 py-4">Narrative Description</th>
                <th className="px-6 py-4 text-right">Ledger Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium text-slate-700 dark:text-slate-200">
              {filtered.map((t) => (
                <tr 
                  key={t.id} 
                  onClick={() => setSelectedTransaction(t)}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer group"
                >
                  <td className="px-6 py-4">
                    <div>
                      <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500 block">
                        {new Date(t.date).toLocaleDateString()}
                      </span>
                      <span className="block text-[10px] text-indigo-500 font-bold mt-0.5">
                        Ref: #{t.id.slice(0, 8).toUpperCase()}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div>
                      <p className="font-extrabold text-slate-800 dark:text-white group-hover:text-indigo-500 transition-colors">
                        {getMemberName(t.memberId)}
                      </p>
                      <p className="text-[10px] font-mono text-slate-400 mt-0.5">
                        {getMemberCode(t.memberId)}
                      </p>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider border ${
                      t.type === TransactionType.SAVINGS ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400' :
                      t.type === TransactionType.LOAN_REPAYMENT ? 'bg-blue-500/10 border-blue-500/20 text-blue-600 dark:text-blue-400' :
                      t.type === TransactionType.LOAN_DISBURSEMENT ? 'bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400' :
                      t.type === TransactionType.FINE ? 'bg-rose-500/10 border-rose-500/20 text-rose-600 dark:text-rose-400' :
                      'bg-slate-500/10 border-slate-500/20 text-slate-600 dark:text-slate-400'
                    }`}>
                      {t.type.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    {t.dueDate ? (
                      <div className="flex items-center gap-1.5">
                        <Calendar size={13} className="text-slate-400" />
                        <span className={`font-semibold ${
                          new Date(t.dueDate) < new Date() && t.type !== TransactionType.LOAN_REPAYMENT 
                            ? 'text-rose-500' 
                            : 'text-slate-600 dark:text-slate-400'
                        }`}>
                          {new Date(t.dueDate).toLocaleDateString()}
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-300 dark:text-slate-700 text-xs">—</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-slate-500 dark:text-slate-400 max-w-[200px] truncate italic">
                    "{t.description}"
                  </td>
                  <td className={`px-6 py-4 text-right font-mono font-black text-sm ${
                    t.type === TransactionType.SAVINGS || t.type === TransactionType.LOAN_REPAYMENT 
                      ? 'text-emerald-600 dark:text-emerald-400' 
                      : 'text-rose-500'
                  }`}>
                    <div className="flex items-center justify-end space-x-1">
                      <span>{t.type === TransactionType.SAVINGS || t.type === TransactionType.LOAN_REPAYMENT ? '+' : '−'}</span>
                      <span>{formatter.format(t.amount)}</span>
                    </div>
                  </td>
                </tr>
              ))}
              
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center text-slate-400 dark:text-slate-500 italic">
                    <History size={44} className="mx-auto mb-3 opacity-10 text-indigo-500 animate-pulse" />
                    <p className="font-bold">No Records in Ledger</p>
                    <p className="text-[10px] font-medium text-slate-400 mt-1">Adjust search parameters or choose a wider date filter</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

      </div>

      {/* SACCORA DIGITAL RECEIPT DETAILED MODAL */}
      {selectedTransaction && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200 print:relative print:p-0 print:bg-white">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300 print:border-0 print:shadow-none print:w-full print:rounded-none">
            
            {/* Modal Controls (Hidden on Print) */}
            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-850 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center print:hidden">
              <span className="text-xs font-black uppercase tracking-widest text-slate-500 flex items-center gap-2">
                <Receipt size={16} className="text-indigo-500" />
                Receipt Audit Explorer
              </span>
              <button 
                onClick={() => setSelectedTransaction(null)}
                className="text-slate-400 hover:text-slate-800 dark:hover:text-white p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all"
              >
                ✕
              </button>
            </div>

            {/* Official Receipt Frame */}
            <div className="p-8 space-y-6 relative" id="saccora-receipt">
              
              {/* Aesthetic Logo / Artistic Watermark in Background */}
              <div className="absolute inset-0 flex items-center justify-center opacity-[0.015] dark:opacity-[0.03] pointer-events-none select-none">
                <svg width="300" height="300" viewBox="0 0 100 100" fill="currentColor">
                  <path d="M50,10 L90,35 L90,65 L50,90 L10,65 L10,35 Z" stroke="currentColor" strokeWidth="2" fill="none" />
                  <circle cx="50" cy="50" r="15" fill="none" stroke="currentColor" strokeWidth="2" />
                </svg>
              </div>

              {/* Receipt Header */}
              <div className="text-center space-y-1 pb-6 border-b border-dashed border-slate-200 dark:border-slate-800">
                <h3 className="text-2xl font-black text-indigo-600 dark:text-indigo-400 tracking-tight">SACCORA</h3>
                <p className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest">Verifiable Digital Receipt</p>
                <p className="text-[9px] text-slate-400">Cooperatives Solidarity Network • Cloud Node</p>
              </div>

              {/* Receipt Body Meta */}
              <div className="grid grid-cols-2 gap-y-4 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Receipt Number</span>
                  <span className="font-mono font-black text-slate-800 dark:text-white uppercase">
                    REC-{selectedTransaction.id.slice(0, 12).toUpperCase()}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Verifiable Signature</span>
                  <span className="font-mono font-black text-slate-800 dark:text-white uppercase">
                    SIG-{selectedTransaction.id.slice(24).toUpperCase()}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Posting Date</span>
                  <span className="font-bold text-slate-800 dark:text-white">
                    {new Date(selectedTransaction.date).toLocaleDateString()}
                  </span>
                  <span className="block text-[10px] text-slate-400 mt-0.5">
                    {new Date(selectedTransaction.date).toLocaleTimeString()}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Member Audited</span>
                  <span className="font-extrabold text-slate-800 dark:text-white">
                    {getMemberName(selectedTransaction.memberId)}
                  </span>
                  <span className="block font-mono text-[10px] text-indigo-500 font-bold mt-0.5">
                    {getMemberCode(selectedTransaction.memberId)}
                  </span>
                </div>
              </div>

              {/* Receipt Ledger Table */}
              <div className="border-t border-b border-slate-100 dark:border-slate-800 py-4 my-4">
                <div className="flex justify-between text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-2">
                  <span>Ledger Description</span>
                  <span className="text-right">Allocation Amount</span>
                </div>
                <div className="flex justify-between items-start text-xs">
                  <div className="space-y-1 max-w-[70%]">
                    <p className="font-extrabold text-slate-800 dark:text-white">
                      {selectedTransaction.type.replace('_', ' ')}
                    </p>
                    <p className="text-slate-500 italic text-[11px]">
                      "{selectedTransaction.description}"
                    </p>
                    {selectedTransaction.dueDate && (
                      <p className="text-[10px] text-amber-500 font-semibold">
                        Due Schedule: {new Date(selectedTransaction.dueDate).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <span className={`font-mono font-black text-base ${
                      selectedTransaction.type === TransactionType.SAVINGS || selectedTransaction.type === TransactionType.LOAN_REPAYMENT 
                        ? 'text-emerald-600 dark:text-emerald-400' 
                        : 'text-rose-500'
                    }`}>
                      {selectedTransaction.type === TransactionType.SAVINGS || selectedTransaction.type === TransactionType.LOAN_REPAYMENT ? '+' : '−'}
                      {formatter.format(selectedTransaction.amount)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Verified Badge */}
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-100 dark:border-slate-800/80 flex items-center space-x-3">
                <div className="bg-emerald-500/10 p-1.5 rounded-full text-emerald-500">
                  <ShieldCheck size={18} />
                </div>
                <div>
                  <h4 className="text-[11px] font-black text-slate-800 dark:text-white uppercase tracking-wider">Verifiable Transaction</h4>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500">
                    This transaction has been permanently anchored in Saccora's secure digital ledger.
                  </p>
                </div>
              </div>

              {/* Action row (Print, PDF, copy) */}
              <div className="flex flex-wrap sm:flex-nowrap gap-2 pt-4 border-t border-slate-100 dark:border-slate-850/60 print:hidden">
                <button
                  onClick={() => handleCopyId(selectedTransaction.id)}
                  className="flex-1 px-3 py-2.5 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center space-x-1.5 border border-slate-200/50 dark:border-slate-700"
                >
                  {copiedTxId === selectedTransaction.id ? (
                    <>
                      <Check size={14} className="text-emerald-500" />
                      <span className="text-emerald-500">ID Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={14} />
                      <span>Copy Audit ID</span>
                    </>
                  )}
                </button>

                <button
                  onClick={() => {
                    const member = members.find(m => m.id === selectedTransaction.memberId);
                    const symbol = StorageService.getCurrencySymbol();
                    PDFGeneratorService.exportTransactionReceiptPDF(
                      selectedTransaction,
                      member?.name || 'SACCO Depositor',
                      symbol
                    );
                  }}
                  className="flex-1 px-3 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center space-x-1.5 shadow-lg shadow-emerald-600/15"
                >
                  <FileText size={14} />
                  <span>Download PDF Receipt</span>
                </button>

                <button
                  onClick={handlePrintReceipt}
                  className="px-3 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center space-x-1.5 shadow-lg shadow-indigo-600/15"
                >
                  <Printer size={14} />
                  <span>Print</span>
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default TransactionHistory;
