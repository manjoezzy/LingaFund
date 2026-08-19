import React, { useState, useMemo } from 'react';
import { 
  Share2, 
  Coins, 
  TrendingUp, 
  ArrowRight, 
  Download, 
  User, 
  Wallet, 
  DollarSign, 
  CheckCircle, 
  AlertTriangle, 
  FileText, 
  Smartphone, 
  Mail, 
  MessageSquare, 
  Sparkles,
  Printer,
  Copy,
  Check,
  RefreshCw,
  Award
} from 'lucide-react';
import { Member, TransactionType, TransactionRecord } from '../types';
import { StorageService } from '../services/storage';
import { AutoFitText } from '../components/AutoFitText';

interface ShareoutCalculatorProps {
  members: Member[];
  onRefresh: () => void;
}

export const ShareoutCalculator: React.FC<ShareoutCalculatorProps> = ({ members, onRefresh }) => {
  const [totalDividendsInput, setTotalDividendsInput] = useState<string>('500');
  const [shareoutMethod, setShareoutMethod] = useState<'PRO_RATA_SAVINGS' | 'EQUAL'>('PRO_RATA_SAVINGS');
  const [rollOver, setRollOver] = useState<boolean>(false);
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [shareoutCompleted, setShareoutCompleted] = useState<boolean>(false);
  const [selectedBulkTab, setSelectedBulkTab] = useState<'mpesa' | 'physical' | 'announcement'>('mpesa');
  const [copiedText, setCopiedText] = useState<boolean>(false);

  const formatter = {
    format: (val: number) => StorageService.formatCurrency(val)
  };

  const totalDividends = parseFloat(totalDividendsInput) || 0;

  // Filter only active members for shareout calculations
  const activeMembers = useMemo(() => {
    return members.filter(m => m.status === 'ACTIVE');
  }, [members]);

  const totalSavingsPool = useMemo(() => {
    return activeMembers.reduce((sum, m) => sum + (m.totalSavings || 0), 0);
  }, [activeMembers]);

  // Calculations for each member
  const shareoutCalculations = useMemo(() => {
    if (activeMembers.length === 0) return [];
    
    return activeMembers.map(m => {
      const savings = m.totalSavings || 0;
      const ratio = totalSavingsPool > 0 ? savings / totalSavingsPool : 0;
      
      let dividend = 0;
      if (shareoutMethod === 'PRO_RATA_SAVINGS') {
        dividend = totalDividends * ratio;
      } else {
        dividend = totalDividends / activeMembers.length;
      }

      const totalPayout = rollOver ? dividend : (savings + dividend);

      return {
        member: m,
        savings,
        ratio,
        dividend,
        totalPayout
      };
    });
  }, [activeMembers, totalSavingsPool, totalDividends, shareoutMethod, rollOver]);

  const totalPayoutPool = useMemo(() => {
    return shareoutCalculations.reduce((sum, item) => sum + item.totalPayout, 0);
  }, [shareoutCalculations]);

  // Execute actual shareout on the ledger
  const handleExecuteShareout = () => {
    if (activeMembers.length === 0) {
      alert('No active members available for cycle shareout.');
      return;
    }

    if (confirm(`Are you absolutely sure you want to execute this End-of-Cycle Shareout? \n\nThis will register dividends for all active members. \nIf Rollover is unchecked, individual savings will reset to $0.`)) {
      setIsExecuting(true);

      setTimeout(() => {
        const txs = StorageService.getTransactions();
        const updatedMembers = members.map(m => {
          const calc = shareoutCalculations.find(c => c.member.id === m.id);
          if (calc) {
            // Create Transaction records for shareout payouts
            const shareoutTx: TransactionRecord = {
              id: `tx-shareout-div-${Date.now()}-${m.id.slice(-4)}`,
              memberId: m.id,
              date: new Date().toISOString(),
              type: TransactionType.SAVINGS,
              amount: calc.dividend,
              description: `Cycle Dividend Shareout (${shareoutMethod === 'PRO_RATA_SAVINGS' ? 'Pro-Rata' : 'Equal Share'})`,
              balanceAfter: m.totalSavings + calc.dividend
            };

            // If not rollover, withdraw savings to pay out
            let newSavingsBalance = m.totalSavings + calc.dividend;
            if (!rollOver) {
              const withdrawTx: TransactionRecord = {
                id: `tx-shareout-payout-${Date.now()}-${m.id.slice(-4)}`,
                memberId: m.id,
                date: new Date().toISOString(),
                type: TransactionType.WITHDRAWAL,
                amount: calc.savings + calc.dividend,
                description: `End of Cycle Shareout Disbursed payout`,
                balanceAfter: 0
              };
              txs.push(shareoutTx, withdrawTx);
              newSavingsBalance = 0;
            } else {
              txs.push(shareoutTx);
            }

            return {
              ...m,
              totalSavings: newSavingsBalance
            };
          }
          return m;
        });

        StorageService.saveMembers(updatedMembers);
        StorageService.saveTransactions(txs);
        
        setIsExecuting(false);
        setShareoutCompleted(true);
        onRefresh();
        alert('End of Cycle Shareout has been permanently recorded in Saccora Master Ledger.');
      }, 1500);
    }
  };

  // Mobile Money M-Pesa Bulk disbursement JSON draft generator
  const mpesaBulkJson = useMemo(() => {
    const list = shareoutCalculations.map(c => ({
      Phone: c.member.phone,
      Name: c.member.name,
      Amount: Math.round(c.totalPayout),
      Reference: `COOP_SHAREOUT_${new Date().getFullYear()}`,
      Narrative: `End of Cycle Payout`
    }));
    return JSON.stringify(list, null, 2);
  }, [shareoutCalculations]);

  // Physical envelope cash breakdown logic helper
  const getEnvelopeBreakdown = (amount: number) => {
    let remaining = Math.round(amount);
    const notes = [100, 50, 20, 10, 5, 1];
    const breakdown: { [key: number]: number } = {};
    
    notes.forEach(note => {
      const count = Math.floor(remaining / note);
      if (count > 0) {
        breakdown[note] = count;
        remaining %= note;
      }
    });

    return breakdown;
  };

  // Group text message for WhatsApp/SMS copy paste
  const announcementText = useMemo(() => {
    const sId = StorageService.getSaccoId();
    let text = `📢 *SACCORA SOLIDARITY CYCLE SHAREOUT REPORT* 📢\n`;
    text += `Cooperative ID: ${sId}\n`;
    text += `Total Accumulated Savings: ${formatter.format(totalSavingsPool)}\n`;
    text += `Dividends Distributed: ${formatter.format(totalDividends)}\n`;
    text += `Sharing Protocol: ${shareoutMethod === 'PRO_RATA_SAVINGS' ? 'Pro-Rata Savings' : 'Equal Share'}\n`;
    text += `Status: ${rollOver ? 'Rolled over savings + dividends paid out' : 'Full payout executed'}\n\n`;
    text += `*Individual Payouts Breakdown:*\n`;
    
    shareoutCalculations.forEach(c => {
      text += `• ${c.member.name}: Savings: ${formatter.format(c.savings)} | Dividend: ${formatter.format(c.dividend)} | *Total Payout: ${formatter.format(c.totalPayout)}*\n`;
    });
    
    text += `\nThank you for choosing solidarity community finance! 🚀`;
    return text;
  }, [shareoutCalculations, totalSavingsPool, totalDividends, shareoutMethod, rollOver]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 text-left">
      
      {/* Premium Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 p-8 rounded-3xl border border-slate-700/50 shadow-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative overflow-hidden text-white">
        <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>
        
        <div className="space-y-2">
          <div className="flex items-center space-x-2 text-indigo-400 font-bold uppercase tracking-widest text-xs">
            <Share2 size={16} />
            <span>Village VSLA Dividend Engine</span>
          </div>
          <h1 className="text-3xl font-black tracking-tight">Cycle Shareout & Dividends</h1>
          <p className="text-slate-300 max-w-xl text-sm leading-relaxed">
            Distribute group savings, calculate interest and penalty dividend payouts pro-rata, and extract bulk cellular disbursements for members.
          </p>
        </div>

        <div className="bg-white/5 border border-white/10 px-5 py-4 rounded-2xl shrink-0 flex items-center space-x-4 min-w-[200px] max-w-xs">
          <div className="p-3 bg-indigo-500/20 rounded-xl text-indigo-400 shrink-0">
            <Coins size={24} />
          </div>
          <div className="min-w-0 flex-1">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block truncate">Savings Pool to Share</span>
            <AutoFitText 
              text={formatter.format(totalSavingsPool)} 
              minFontSizeRem={0.8} 
              maxFontSizeRem={1.3} 
              className="text-indigo-400 font-bold" 
            />
          </div>
        </div>
      </div>

      {/* Grid: Inputs Form & Live Summary Statistics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Shareout Criteria Setup Card (Left Column) */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 rounded-3xl shadow-xl space-y-5">
            <div className="flex items-center space-x-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="bg-indigo-500/10 border border-indigo-500/20 p-2.5 rounded-2xl text-indigo-500">
                <Coins size={22} />
              </div>
              <div>
                <h3 className="font-bold text-slate-800 dark:text-slate-100 text-lg">Shareout Parameters</h3>
                <p className="text-[10px] text-slate-400 uppercase tracking-widest font-semibold">VSLA Cycle closing setup</p>
              </div>
            </div>

            <div className="space-y-4">
              {/* Dividends Pot Input */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Total Dividends / Interest Pot ($)</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-extrabold text-base">$</span>
                  <input 
                    type="number"
                    step="0.01"
                    className="w-full pl-8 pr-4 py-3 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none text-base font-black font-mono transition-all"
                    value={totalDividendsInput}
                    onChange={e => setTotalDividendsInput(e.target.value)}
                    placeholder="0.00"
                  />
                </div>
                <p className="text-[9px] text-slate-400">Total accumulated bank interest, micro-loan yields, and late fees pool.</p>
              </div>

              {/* Protocol selector */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Distribution Formula</label>
                <div className="grid grid-cols-2 bg-slate-50 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
                  <button 
                    onClick={() => setShareoutMethod('PRO_RATA_SAVINGS')}
                    className={`py-2 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all ${
                      shareoutMethod === 'PRO_RATA_SAVINGS' 
                        ? 'bg-indigo-600 text-white shadow-md' 
                        : 'text-slate-500'
                    }`}
                  >
                    Pro-Rata Savings
                  </button>
                  <button 
                    onClick={() => setShareoutMethod('EQUAL')}
                    className={`py-2 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all ${
                      shareoutMethod === 'EQUAL' 
                        ? 'bg-indigo-600 text-white shadow-md' 
                        : 'text-slate-500'
                    }`}
                  >
                    Equal Dividends
                  </button>
                </div>
                <p className="text-[9px] text-slate-400">
                  {shareoutMethod === 'PRO_RATA_SAVINGS' 
                    ? 'Dividends allocated proportionately based on individual savings.' 
                    : 'Dividends split equally among all active members.'}
                </p>
              </div>

              {/* Rollover checkbox switch */}
              <div className="flex items-start p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200/50 dark:border-slate-850 rounded-2xl cursor-pointer hover:bg-slate-100/50 transition-all">
                <input
                  type="checkbox"
                  id="rollover"
                  className="mt-1 mr-3 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  checked={rollOver}
                  onChange={e => setRollOver(e.target.checked)}
                />
                <label htmlFor="rollover" className="cursor-pointer">
                  <span className="text-xs font-black text-slate-800 dark:text-white block">Roll-over Capital Pool</span>
                  <span className="text-[10px] text-slate-400 mt-0.5 block leading-tight">Keep core savings locked for next cycle; pay out dividends only.</span>
                </label>
              </div>

              {/* Trigger Shareout Button */}
              <button 
                onClick={handleExecuteShareout}
                disabled={isExecuting || activeMembers.length === 0}
                className={`w-full py-4 bg-gradient-to-r from-indigo-600 to-indigo-850 text-white font-extrabold uppercase rounded-2xl transition-transform hover:scale-[1.01] flex items-center justify-center space-x-2 shadow-lg disabled:opacity-50 text-xs tracking-wider`}
              >
                {isExecuting ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>Processing Shareout...</span>
                  </>
                ) : shareoutCompleted ? (
                  <>
                    <CheckCircle size={14} className="text-emerald-400" />
                    <span>Shareout Executed!</span>
                  </>
                ) : (
                  <>
                    <Share2 size={14} />
                    <span>Commit Cycle Shareout</span>
                  </>
                )}
              </button>

              {shareoutCompleted && (
                <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40 text-emerald-800 dark:text-emerald-400 text-[10px] leading-relaxed rounded-xl font-medium">
                  🎉 Cycle closing finalized. Individual savings have been updated and dividends recorded into the ledger audits successfully!
                </div>
              )}
            </div>
          </div>

          {/* Quick Notice */}
          <div className="bg-amber-50 dark:bg-amber-950/15 border border-amber-100 dark:border-amber-900/30 p-5 rounded-3xl flex items-start space-x-3">
            <AlertTriangle size={18} className="text-amber-500 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h5 className="text-xs font-bold text-amber-900 dark:text-amber-400 uppercase tracking-wide">Closing Checklist</h5>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Ensure all outstanding loans are fully cleared or written off before closed loop distribution. Shareouts cannot be automatically reversed once finalized.
              </p>
            </div>
          </div>
        </div>

        {/* Shareout Payout Ledger Sheet (Right Columns) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-100 dark:border-slate-800 overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center flex-wrap gap-4">
              <div>
                <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center">
                  <Award size={20} className="mr-2 text-indigo-500" />
                  Calculated Cycle Distribution Sheet
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Calculations based on $ {totalSavingsPool.toLocaleString()} group capitalization</p>
              </div>
              <button 
                onClick={() => window.print()}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200/50 dark:border-slate-700 rounded-xl text-[10px] font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 uppercase tracking-wide"
              >
                <Printer size={12} />
                <span>Print Payroll</span>
              </button>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50/50 dark:bg-slate-800/30 text-slate-400 dark:text-slate-500 text-[10px] font-bold uppercase tracking-widest border-b border-slate-100 dark:border-slate-800">
                    <th className="px-6 py-4">Sacco Member</th>
                    <th className="px-6 py-4">Accumulated Savings</th>
                    <th className="px-6 py-4">Share Ratio</th>
                    <th className="px-6 py-4">Dividend Earned</th>
                    <th className="px-6 py-4 text-right">Estimated Payout</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {shareoutCalculations.map((c) => (
                    <tr key={c.member.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-6 py-4">
                        <div>
                          <p className="font-extrabold text-slate-800 dark:text-slate-100">{c.member.name}</p>
                          <p className="text-[10px] font-mono font-bold text-slate-400">{c.member.memberId}</p>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                        {formatter.format(c.savings)}
                      </td>
                      <td className="px-6 py-4 font-mono text-xs font-semibold text-indigo-500">
                        {(c.ratio * 100).toFixed(2)}%
                      </td>
                      <td className="px-6 py-4 font-mono text-xs font-bold text-emerald-500">
                        {formatter.format(c.dividend)}
                      </td>
                      <td className="px-6 py-4 text-right font-mono text-xs font-black text-slate-900 dark:text-white">
                        {formatter.format(c.totalPayout)}
                      </td>
                    </tr>
                  ))}
                  {shareoutCalculations.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-slate-400 italic">No active member profiles available for closing distribution.</td>
                    </tr>
                  )}
                  <tr className="bg-slate-50/50 dark:bg-slate-900/60 font-black text-slate-800 dark:text-slate-200">
                    <td className="px-6 py-4 text-xs">Total Closing Sheet Summary:</td>
                    <td className="px-6 py-4 font-mono text-xs text-slate-900 dark:text-white">{formatter.format(totalSavingsPool)}</td>
                    <td className="px-6 py-4 font-mono text-xs text-indigo-500">100.00%</td>
                    <td className="px-6 py-4 font-mono text-xs text-emerald-500">{formatter.format(totalDividends)}</td>
                    <td className="px-6 py-4 text-right font-mono text-xs text-indigo-600 dark:text-indigo-400">{formatter.format(totalPayoutPool)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Saccora Common Sharing & MobileMoney/Cash Distribution Portals */}
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 rounded-3xl shadow-xl space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h4 className="font-extrabold text-slate-800 dark:text-slate-100 text-sm">Disbursement Channels</h4>
                <p className="text-[10px] text-slate-400">Village cooperative sharing options and mobile draft systems</p>
              </div>

              {/* Toggles */}
              <div className="flex bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200/50 dark:border-slate-800 shrink-0">
                <button
                  onClick={() => setSelectedBulkTab('mpesa')}
                  className={`flex items-center space-x-1 px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-all ${
                    selectedBulkTab === 'mpesa' ? 'bg-white dark:bg-slate-800 shadow-sm text-slate-900 dark:text-white' : 'text-slate-400'
                  }`}
                >
                  <Smartphone size={12} />
                  <span>Bulk Mobile Money</span>
                </button>
                <button
                  onClick={() => setSelectedBulkTab('physical')}
                  className={`flex items-center space-x-1 px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-all ${
                    selectedBulkTab === 'physical' ? 'bg-white dark:bg-slate-800 shadow-sm text-slate-900 dark:text-white' : 'text-slate-400'
                  }`}
                >
                  <FileText size={12} />
                  <span>Envelope Cash Notes</span>
                </button>
                <button
                  onClick={() => setSelectedBulkTab('announcement')}
                  className={`flex items-center space-x-1 px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-all ${
                    selectedBulkTab === 'announcement' ? 'bg-white dark:bg-slate-800 shadow-sm text-slate-900 dark:text-white' : 'text-slate-400'
                  }`}
                >
                  <MessageSquare size={12} />
                  <span>Group Bulletin</span>
                </button>
              </div>
            </div>

            {/* Tab 1: M-Pesa / Mobile Money Bulk Draft */}
            {selectedBulkTab === 'mpesa' && (
              <div className="space-y-4">
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Bulk Cellular disbursement payload formatted for direct upload into telecommunication gateways (M-Pesa Bulk Payment Portal, MTN MoMo Bulk Pay, Airtel Money Corporate Suite).
                </p>
                <div className="relative">
                  <pre className="p-4 bg-slate-950 text-emerald-400 font-mono text-[10px] rounded-2xl overflow-x-auto max-h-56 leading-relaxed border border-slate-850">
                    {mpesaBulkJson}
                  </pre>
                  <button
                    onClick={() => copyToClipboard(mpesaBulkJson)}
                    className="absolute top-3 right-3 p-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-lg text-[10px] flex items-center space-x-1 font-bold tracking-wide hover:text-white transition-all"
                  >
                    {copiedText ? <CheckCircle size={12} className="text-emerald-400" /> : <Copy size={12} />}
                    <span>{copiedText ? 'Copied' : 'Copy Payload'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Tab 2: Envelope Cash Breakdown */}
            {selectedBulkTab === 'physical' && (
              <div className="space-y-4">
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  For village SACCOs that disburse cash physically. Below is the exact bank note denomination breakdown calculated for each member's custom cash envelope.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {shareoutCalculations.map(c => {
                    const breakdown = getEnvelopeBreakdown(c.totalPayout);
                    return (
                      <div key={c.member.id} className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200/40 dark:border-slate-850 rounded-2xl space-y-2">
                        <div className="flex justify-between items-center border-b border-slate-200/40 dark:border-slate-850 pb-1.5">
                          <span className="font-extrabold text-xs text-slate-900 dark:text-white">{c.member.name}</span>
                          <span className="font-mono text-xs font-black text-indigo-500">{formatter.format(c.totalPayout)}</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 text-[9px] font-bold">
                          {Object.keys(breakdown).length === 0 ? (
                            <span className="text-slate-400 italic">No notes required.</span>
                          ) : (
                            Object.entries(breakdown).map(([note, count]) => (
                              <span key={note} className="px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800 rounded-lg text-slate-600 dark:text-slate-400">
                                ${note}s: <strong className="text-slate-900 dark:text-white">{count}</strong>
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Tab 3: Group Chat Announcement */}
            {selectedBulkTab === 'announcement' && (
              <div className="space-y-4">
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Generate standard bulletin announcement for WhatsApp groups, Telegram, or SMS. Copy and paste to broadcast results transparently.
                </p>
                <div className="relative">
                  <textarea
                    readOnly
                    className="w-full p-4 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 font-mono text-[10px] rounded-2xl min-h-[160px] max-h-56 border border-slate-200 dark:border-slate-800 focus:outline-none leading-relaxed"
                    value={announcementText}
                  />
                  <button
                    onClick={() => copyToClipboard(announcementText)}
                    className="absolute top-3 right-3 p-2 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-lg text-[10px] flex items-center space-x-1 font-bold tracking-wide border border-slate-800 hover:text-white transition-all"
                  >
                    {copiedText ? <CheckCircle size={12} className="text-emerald-400" /> : <Copy size={12} />}
                    <span>{copiedText ? 'Copied text' : 'Copy Broadcast'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
