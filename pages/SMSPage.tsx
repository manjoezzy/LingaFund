import React, { useState, useEffect } from 'react';
import { 
  MessageSquare, 
  Send, 
  Users, 
  FileText, 
  Sliders, 
  History, 
  CheckCircle, 
  AlertCircle, 
  RefreshCw, 
  ChevronRight, 
  HelpCircle,
  Database,
  Trash2
} from 'lucide-react';
import { Member } from '../types';
import { StorageService } from '../services/storage';

interface SMSPageProps {
  members: Member[];
  onRefresh: () => void;
}

interface SMSLog {
  id: string;
  timestamp: string;
  recipient: string;
  phone: string;
  message: string;
  status: 'DELIVERED' | 'SENT' | 'FAILED';
  provider: string;
}

interface SMSTemplate {
  id: string;
  name: string;
  content: string;
  variables: string[];
}

export const SMSPage: React.FC<SMSPageProps> = ({ members, onRefresh }) => {
  const [activeTab, setActiveTab] = useState<'broadcast' | 'templates' | 'gateway'>('broadcast');
  
  // Custom SMS broadcast states
  const [targetType, setTargetType] = useState<'individual' | 'all' | 'group'>('individual');
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [selectedGroup, setSelectedGroup] = useState<string>('group-1-uuid');
  const [smsMessage, setSmsMessage] = useState<string>('');
  const [charCount, setCharCount] = useState<number>(0);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [toast, setToast] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Group options matching seeded data
  const groups = [
    { id: 'group-1-uuid', name: 'Saccora Solidarity Alpha', code: 'SSA-01' },
    { id: 'group-2-uuid', name: 'Agri-Grow Solidarity Circle', code: 'AGC-02' }
  ];

  // Templates
  const [templates, setTemplates] = useState<SMSTemplate[]>([
    {
      id: 'temp-savings',
      name: 'Savings Deposit Receipt',
      content: 'Hello {Name}, we have received your weekly savings contribution of ${Amount}. Your new savings balance is ${Balance}. Thank you for building mutual trust.',
      variables: ['{Name}', '{Amount}', '{Balance}']
    },
    {
      id: 'temp-loan-overdue',
      name: 'Loan Repayment Alert',
      content: 'Urgent Saccora Alert: Hello {Name}, your monthly repayment of ${Amount} for loan {LoanId} is past due. Please resolve to avoid solidarity circle impact.',
      variables: ['{Name}', '{Amount}', '{LoanId}']
    },
    {
      id: 'temp-meeting',
      name: 'Circle Meeting Invitation',
      content: 'Cooperative Reminder: Hello {Name}, your solidarity group {Group} will hold its weekly cycle meeting on {Day} at 4 PM. Attendance is mandatory.',
      variables: ['{Name}', '{Group}', '{Day}']
    },
    {
      id: 'temp-general',
      name: 'General Notice Broadcast',
      content: 'Saccora Notice: Hello {Name}, please note that our cooperative interest audit dividend will be processed on the next cycle rotation.',
      variables: ['{Name}']
    }
  ]);

  // SMS Gateway config states
  const [smsProvider, setSmsProvider] = useState<string>('AfricasTalking');
  const [senderId, setSenderId] = useState<string>('SACCORA');
  const [smsApiKey, setSmsApiKey] = useState<string>('sh_sandbox_sms_99182abcf3123');
  const [deliveryReports, setDeliveryReports] = useState<boolean>(true);

  // SMS dispatch logs
  const [smsLogs, setSmsLogs] = useState<SMSLog[]>([]);

  // Load logs
  useEffect(() => {
    const savedLogs = localStorage.getItem('saccora_sms_logs');
    if (savedLogs) {
      setSmsLogs(JSON.parse(savedLogs));
    } else {
      const initialLogs: SMSLog[] = [
        {
          id: 'sms-1',
          timestamp: new Date(Date.now() - 40 * 60 * 1000).toISOString(),
          recipient: 'Jane Namubiru',
          phone: '+256772123456',
          message: 'Hello Jane Namubiru, we have received your weekly savings contribution of $550. Your new savings balance is $1550. Thank you for building mutual trust.',
          status: 'DELIVERED',
          provider: 'AfricasTalking'
        },
        {
          id: 'sms-2',
          timestamp: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
          recipient: 'Grace Achieng',
          phone: '+256782555666',
          message: 'Urgent Saccora Alert: Hello Grace Achieng, your monthly repayment of $750 for loan Agri-Grow-912 is past due. Please resolve to avoid solidarity circle impact.',
          status: 'DELIVERED',
          provider: 'AfricasTalking'
        }
      ];
      localStorage.setItem('saccora_sms_logs', JSON.stringify(initialLogs));
      setSmsLogs(initialLogs);
    }
  }, []);

  // Update char count
  useEffect(() => {
    setCharCount(smsMessage.length);
  }, [smsMessage]);

  const addSmsLog = (log: Omit<SMSLog, 'id' | 'timestamp'>) => {
    const newLog: SMSLog = {
      ...log,
      id: `sms-${Date.now()}`,
      timestamp: new Date().toISOString()
    };
    const updated = [newLog, ...smsLogs];
    setSmsLogs(updated);
    localStorage.setItem('saccora_sms_logs', JSON.stringify(updated));
  };

  const handleApplyTemplate = (template: SMSTemplate) => {
    let text = template.content;
    
    // Attempt intelligent replace if an individual is selected
    if (targetType === 'individual' && selectedMemberId) {
      const m = members.find(member => member.id === selectedMemberId);
      if (m) {
        text = text
          .replace(/{Name}/g, m.name)
          .replace(/{Amount}/g, '250')
          .replace(/{Balance}/g, m.totalSavings.toString())
          .replace(/{LoanId}/g, m.outstandingBalance > 0 ? 'CFLN881' : 'None')
          .replace(/{Group}/g, m.groupId || 'Solidarity Group')
          .replace(/{Day}/g, 'Wednesday');
      }
    } else {
      // General fallbacks
      text = text
        .replace(/{Name}/g, 'Member Name')
        .replace(/{Amount}/g, 'Contribution')
        .replace(/{Balance}/g, 'Current Balance')
        .replace(/{LoanId}/g, 'LNID')
        .replace(/{Group}/g, 'Group Name')
        .replace(/{Day}/g, 'Scheduled Day');
    }

    setSmsMessage(text);
    setToast({ text: `Template "${template.name}" applied successfully.`, type: 'success' });
  };

  const handleSendSMS = (e: React.FormEvent) => {
    e.preventDefault();
    if (!smsMessage.trim()) {
      setToast({ text: 'SMS message text cannot be empty.', type: 'error' });
      return;
    }

    setIsSending(true);

    setTimeout(() => {
      let dispatchedCount = 0;
      let recipientsList: string[] = [];
      let phonesList: string[] = [];

      if (targetType === 'individual') {
        if (!selectedMemberId) {
          setIsSending(false);
          setToast({ text: 'Please select an individual recipient.', type: 'error' });
          return;
        }
        const m = members.find(member => member.id === selectedMemberId);
        if (m) {
          recipientsList.push(m.name);
          phonesList.push(m.phone || '+256770000000');
          dispatchedCount = 1;
        }
      } else if (targetType === 'all') {
        recipientsList = members.map(m => m.name);
        phonesList = members.map(m => m.phone || '+256770000000');
        dispatchedCount = members.length;
      } else if (targetType === 'group') {
        const selectedGroupObj = groups.find(g => g.id === selectedGroup);
        // Simulate sending to group members (all demo members for simplicity)
        recipientsList = members.slice(0, 2).map(m => m.name);
        phonesList = members.slice(0, 2).map(m => m.phone || '+256770000000');
        dispatchedCount = recipientsList.length;
      }

      if (dispatchedCount === 0) {
        setIsSending(false);
        setToast({ text: 'No matching recipients found.', type: 'error' });
        return;
      }

      // Log dispatch activity
      recipientsList.forEach((name, index) => {
        // Personlized text replacement if bulk
        const textPersonalized = smsMessage.replace(/{Name}/g, name);
        addSmsLog({
          recipient: name,
          phone: phonesList[index],
          message: textPersonalized,
          status: 'DELIVERED',
          provider: smsProvider
        });
      });

      setIsSending(false);
      setSmsMessage('');
      setToast({ 
        text: `Successfully dispatched ${dispatchedCount} SMS message(s) through ${smsProvider} Gateway!`, 
        type: 'success' 
      });

    }, 1500);
  };

  const handleClearLogs = () => {
    localStorage.removeItem('saccora_sms_logs');
    setSmsLogs([]);
    setToast({ text: 'SMS dispatch logs cleared successfully.', type: 'success' });
  };

  const handleUpdateTemplate = (id: string, newContent: string) => {
    setTemplates(templates.map(t => t.id === id ? { ...t, content: newContent } : t));
    setToast({ text: 'Template structure updated.', type: 'success' });
  };

  return (
    <div className="space-y-6 text-left">
      {/* Toast */}
      {toast && (
        <div className={`p-4 rounded-2xl flex items-center justify-between border ${
          toast.type === 'success' 
            ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-100 dark:border-emerald-900/40 text-emerald-800 dark:text-emerald-400' 
            : 'bg-rose-50 dark:bg-rose-950/20 border-rose-100 dark:border-rose-900/40 text-rose-800 dark:text-rose-400'
        }`}>
          <div className="flex items-center space-x-2">
            <CheckCircle size={18} />
            <span className="text-xs font-semibold">{toast.text}</span>
          </div>
          <button 
            onClick={() => setToast(null)}
            className="text-[10px] font-black uppercase hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-3xl border border-slate-100 dark:border-slate-800/85 shadow-lg">
        <div className="max-w-xl">
          <div className="flex items-center space-x-2 text-indigo-600 dark:text-indigo-400 font-extrabold text-[10px] uppercase tracking-wider mb-1">
            <MessageSquare size={12} className="animate-pulse" />
            <span>Cooperative Communications Center</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">SMS Notifications</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
            Send bulk announcements, automated loan reminders, customized deposit receipt messages, and view dispatch audits.
          </p>
        </div>

        {/* Action Tabs */}
        <div className="flex flex-wrap sm:flex-nowrap w-full md:w-auto bg-slate-100 dark:bg-slate-950 p-1 rounded-2xl border border-slate-200/50 dark:border-slate-850 gap-1 shrink-0 z-10">
          <button
            onClick={() => setActiveTab('broadcast')}
            className={`flex-1 sm:flex-initial flex items-center justify-center space-x-1.5 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer ${
              activeTab === 'broadcast'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Send size={13} />
            <span>Send Broadcast</span>
          </button>
          <button
            onClick={() => setActiveTab('templates')}
            className={`flex-1 sm:flex-initial flex items-center justify-center space-x-1.5 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer ${
              activeTab === 'templates'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <FileText size={13} />
            <span>Templates</span>
          </button>
          <button
            onClick={() => setActiveTab('gateway')}
            className={`flex-1 sm:flex-initial flex items-center justify-center space-x-1.5 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer ${
              activeTab === 'gateway'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Sliders size={13} />
            <span>SMS Config</span>
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Form Panel */}
        <div className="lg:col-span-7">
          
          {/* Send Broadcast Tab */}
          {activeTab === 'broadcast' && (
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800/80 shadow-xl space-y-6">
              <div className="border-b border-slate-100 dark:border-slate-800/80 pb-4">
                <h3 className="text-lg font-black text-slate-900 dark:text-white">Compose Outbox Message</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Select your dispatch targets and compose a clear notification. You can use variables or preset templates on the side.
                </p>
              </div>

              <form onSubmit={handleSendSMS} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  
                  {/* Select Recipient Type */}
                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Broadcast Target Scope</label>
                    <div className="grid grid-cols-3 bg-slate-50 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                      <button
                        type="button"
                        onClick={() => setTargetType('individual')}
                        className={`py-2 text-[9px] font-black uppercase rounded-lg transition-all ${
                          targetType === 'individual' ? 'bg-indigo-600 text-white shadow' : 'text-slate-500'
                        }`}
                      >
                        Single Member
                      </button>
                      <button
                        type="button"
                        onClick={() => setTargetType('group')}
                        className={`py-2 text-[9px] font-black uppercase rounded-lg transition-all ${
                          targetType === 'group' ? 'bg-indigo-600 text-white shadow' : 'text-slate-500'
                        }`}
                      >
                        Solidarity Group
                      </button>
                      <button
                        type="button"
                        onClick={() => setTargetType('all')}
                        className={`py-2 text-[9px] font-black uppercase rounded-lg transition-all ${
                          targetType === 'all' ? 'bg-indigo-600 text-white shadow' : 'text-slate-500'
                        }`}
                      >
                        All Members
                      </button>
                    </div>
                  </div>

                  {/* Member Selector */}
                  {targetType === 'individual' && (
                    <div className="space-y-1.5 sm:col-span-2">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Cooperative Member Recipient</label>
                      <select
                        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none"
                        value={selectedMemberId}
                        onChange={(e) => setSelectedMemberId(e.target.value)}
                      >
                        <option value="">-- Choose Member --</option>
                        {members.map(m => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.phone})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Group Selector */}
                  {targetType === 'group' && (
                    <div className="space-y-1.5 sm:col-span-2">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Target Solidarity Circle</label>
                      <select
                        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none"
                        value={selectedGroup}
                        onChange={(e) => setSelectedGroup(e.target.value)}
                      >
                        {groups.map(g => (
                          <option key={g.id} value={g.id}>
                            {g.name} ({g.code})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Message Input */}
                  <div className="space-y-1.5 sm:col-span-2">
                    <div className="flex justify-between items-center">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Message Content</label>
                      <span className={`text-[10px] font-bold ${charCount > 160 ? 'text-amber-500 font-extrabold' : 'text-slate-400'}`}>
                        {charCount} / 160 chars ({Math.ceil(charCount / 160)} SMS units)
                      </span>
                    </div>
                    <textarea
                      rows={5}
                      placeholder="Type your message here. Use {Name} variable to personalize bulk notice dispatches."
                      className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      value={smsMessage}
                      onChange={(e) => setSmsMessage(e.target.value)}
                    />
                  </div>

                </div>

                <button
                  type="submit"
                  disabled={isSending}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase tracking-widest py-4 rounded-xl transition-all flex items-center justify-center space-x-2 shadow-xl shadow-indigo-600/15 disabled:opacity-50"
                >
                  {isSending ? (
                    <>
                      <RefreshCw size={13} className="animate-spin" />
                      <span>Transmitting SMS Payload...</span>
                    </>
                  ) : (
                    <>
                      <Send size={13} />
                      <span>Execute Mobile SMS Dispatch</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          )}

          {/* Templates Tab */}
          {activeTab === 'templates' && (
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800/80 shadow-xl space-y-6">
              <div className="border-b border-slate-100 dark:border-slate-800/80 pb-4">
                <h3 className="text-lg font-black text-slate-900 dark:text-white">Structured Communication Templates</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manage the preset structures of transactional messages to automate cooperative alerts cleanly.
                </p>
              </div>

              <div className="space-y-5">
                {templates.map(t => (
                  <div 
                    key={t.id}
                    className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200/60 dark:border-slate-850 rounded-2xl text-left space-y-3"
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-black text-slate-900 dark:text-white">{t.name}</span>
                      <div className="flex gap-1.5">
                        {t.variables.map(v => (
                          <span key={v} className="text-[9px] bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 rounded font-mono border border-indigo-500/10">
                            {v}
                          </span>
                        ))}
                      </div>
                    </div>
                    
                    <textarea
                      rows={2}
                      className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-[11px] font-semibold text-slate-700 dark:text-slate-300 focus:outline-none"
                      value={t.content}
                      onChange={(e) => handleUpdateTemplate(t.id, e.target.value)}
                    />

                    <div className="flex justify-end">
                      <button
                        onClick={() => {
                          handleApplyTemplate(t);
                          setActiveTab('broadcast');
                        }}
                        className="text-[10px] font-black text-indigo-600 hover:text-indigo-500 flex items-center gap-0.5"
                      >
                        <span>Apply Template</span>
                        <ChevronRight size={10} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Gateway Settings Tab */}
          {activeTab === 'gateway' && (
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800/80 shadow-xl space-y-6">
              <div className="border-b border-slate-100 dark:border-slate-800/80 pb-4">
                <h3 className="text-lg font-black text-slate-900 dark:text-white">SMS Gateway Configuration</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Select and pair Africa's leading cellular network notification providers with Saccora's general ledger.
                </p>
              </div>

              <div className="space-y-5">
                
                {/* Provider Selector */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Core SMS Provider Hub</label>
                  <select
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none"
                    value={smsProvider}
                    onChange={(e) => setSmsProvider(e.target.value)}
                  >
                    <option value="AfricasTalking">Africa's Talking SMS API (Recommended)</option>
                    <option value="Twilio">Twilio Communications</option>
                    <option value="Infobip">Infobip Core Telecom</option>
                    <option value="Saccora Local">Saccora Simulated Outbox Gateway</option>
                  </select>
                </div>

                {/* Sender ID */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Alphanumeric Sender ID (Header)</label>
                  <input
                    type="text"
                    maxLength={11}
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none"
                    value={senderId}
                    onChange={(e) => setSenderId(e.target.value.toUpperCase())}
                  />
                  <p className="text-[9px] text-slate-400 italic">Registered brand header (up to 11 characters) representing the sender identity in SMS outbox.</p>
                </div>

                {/* Secret Key */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Gateway API Secret Key</label>
                  <input
                    type="password"
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:outline-none"
                    value={smsApiKey}
                    onChange={(e) => setSmsApiKey(e.target.value)}
                  />
                </div>

                {/* Delivery Reports Switch */}
                <div className="flex justify-between items-center p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200/50 dark:border-slate-850">
                  <div>
                    <span className="block text-xs font-bold text-slate-900 dark:text-white">Track Delivery Reports</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">Query telco network towers for physical handset delivery logs.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeliveryReports(!deliveryReports)}
                    className={`w-12 h-6 flex items-center rounded-full p-1 transition-all ${
                      deliveryReports ? 'bg-indigo-600 justify-end' : 'bg-slate-300 dark:bg-slate-800 justify-start'
                    }`}
                  >
                    <span className="bg-white w-4 h-4 rounded-full shadow-md"></span>
                  </button>
                </div>

              </div>
            </div>
          )}

        </div>

        {/* Right Audit Sidebar */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Quick Stats Panel */}
          <div className="bg-gradient-to-tr from-indigo-950 to-slate-950 text-white p-6 rounded-3xl border border-slate-800 shadow-xl space-y-4 text-left">
            <div className="flex justify-between items-center">
              <span className="text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 rounded-full font-black uppercase tracking-wider">
                SMS Channel Active
              </span>
              <span className="text-xs font-mono text-slate-400">Gateway: SSA-SMS</span>
            </div>

            <div className="grid grid-cols-2 gap-4 text-left">
              <div>
                <span className="text-[9px] text-slate-400 block uppercase">Monthly Volume</span>
                <span className="text-xl font-black font-mono">1,482</span>
              </div>
              <div>
                <span className="text-[9px] text-slate-400 block uppercase">Outbox Balance</span>
                <span className="text-xl font-black font-mono text-indigo-400">$24.80</span>
              </div>
            </div>
          </div>

          {/* SMS Dispatch Log */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/60 dark:border-slate-800 shadow-lg text-left">
            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center space-x-1.5">
                <Database size={14} className="text-indigo-500" />
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">SMS Broadcast Audit Log</h4>
              </div>
              <button 
                onClick={handleClearLogs}
                className="text-[9px] text-slate-400 hover:text-rose-500 font-bold transition-colors flex items-center gap-0.5"
              >
                <Trash2 size={11} />
                <span>Flush Logs</span>
              </button>
            </div>

            <div className="space-y-3.5 max-h-[350px] overflow-y-auto pr-1">
              {smsLogs.length === 0 ? (
                <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-xl text-center text-[10px] text-slate-400 font-medium border border-dashed border-slate-200 dark:border-slate-800">
                  No SMS dispatch activity registered.
                </div>
              ) : (
                smsLogs.map(log => (
                  <div 
                    key={log.id}
                    className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200/50 dark:border-slate-850 space-y-2 text-[10px] font-semibold text-slate-600 dark:text-slate-300"
                  >
                    <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-850 pb-1.5">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {log.recipient} ({log.phone})
                      </span>
                      <span className="text-[8px] bg-emerald-500/10 text-emerald-500 border border-emerald-500/25 px-1 rounded-full font-black">
                        {log.status}
                      </span>
                    </div>

                    <p className="text-[10.5px] leading-relaxed text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 p-2 rounded-lg border border-slate-100 dark:border-slate-800">
                      {log.message}
                    </p>

                    <div className="flex justify-between text-[9px] text-slate-400 pt-0.5">
                      <span>Gateway: <strong className="text-slate-500 dark:text-slate-300">{log.provider}</strong></span>
                      <span>{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};

export default SMSPage;
