import React, { useState, useMemo } from 'react';
import { 
  Plus, 
  Edit, 
  Search, 
  Trash2, 
  Eye, 
  EyeOff,
  Copy,
  Check,
  Receipt, 
  AlertTriangle, 
  X as CloseIcon, 
  ArrowLeft, 
  Filter, 
  Calendar, 
  UserCheck, 
  UserX, 
  Users, 
  Sparkles, 
  ChevronRight, 
  Phone, 
  ShieldCheck, 
  Shield,
  Lock,
  KeyRound,
  Info,
  TrendingUp,
  AlertCircle,
  FileText,
  CreditCard,
  Printer
} from 'lucide-react';
import { Member, MemberStatus, MemberPosition, TransactionRecord, TransactionType } from '../types';
import { StorageService, generateUUID } from '../services/storage';
import { FinanceEngine } from '../services/finance';
import { PDFGeneratorService } from '../services/pdfGenerator';
import { MemberBusinessCard } from '../components/MemberBusinessCard';
import { MemberSubLoansTrackList } from '../components/MemberSubLoansTrackList';
import { AutoFitText } from '../components/AutoFitText';

interface MemberManagerProps {
  members: Member[];
  onRefresh: () => void;
}

const MemberManager: React.FC<MemberManagerProps> = ({ members, onRefresh }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [showModal, setShowModal] = useState(false);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [showFineModal, setShowFineModal] = useState(false);
  const [showCardsModal, setShowCardsModal] = useState(false);
  const [showSubLoansModal, setShowSubLoansModal] = useState(false);
  const [fineAmount, setFineAmount] = useState('');
  const [fineDueDate, setFineDueDate] = useState('');
  const [fineNote, setFineNote] = useState('Late attendance fine');

  // PIN security visibility toggle in individual ledger
  const [showPin, setShowPin] = useState(false);
  const [copiedPin, setCopiedPin] = useState(false);

  // Member Edit Form States
  const [showEditMemberModal, setShowEditMemberModal] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [editFormData, setEditFormData] = useState({
    name: '',
    phone: '',
    email: '',
    nationalId: '',
    occupation: '',
    address: '',
    status: MemberStatus.ACTIVE,
    position: MemberPosition.MEMBER,
    loginCode: ''
  });

  const handleOpenEditModal = (m: Member) => {
    setEditingMember(m);
    setEditFormData({
      name: m.name || '',
      phone: m.phone || '',
      email: m.email || '',
      nationalId: m.nationalId || '',
      occupation: m.occupation || '',
      address: m.address || '',
      status: m.status || MemberStatus.ACTIVE,
      position: m.position || MemberPosition.MEMBER,
      loginCode: m.loginCode || ''
    });
    setShowEditMemberModal(true);
  };

  const handleSaveMemberEdits = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;

    const currentMembers = StorageService.getMembers();
    const updatedMembers = currentMembers.map(m => {
      if (m.id === editingMember.id) {
        return {
          ...m,
          name: editFormData.name,
          phone: editFormData.phone,
          email: editFormData.email,
          nationalId: editFormData.nationalId,
          occupation: editFormData.occupation,
          address: editFormData.address,
          status: editFormData.status,
          position: editFormData.position,
          loginCode: editFormData.loginCode
        };
      }
      return m;
    });

    StorageService.saveMembers(updatedMembers);
    if (selectedMember && selectedMember.id === editingMember.id) {
      const updated = updatedMembers.find(m => m.id === editingMember.id);
      if (updated) setSelectedMember(updated);
    }
    setShowEditMemberModal(false);
    setEditingMember(null);
    onRefresh();
  };

  // Registration Form States
  const [formData, setFormData] = useState({
    name: '',
    memberId: '',
    phone: '',
    status: MemberStatus.ACTIVE,
    loginCode: '',
    position: MemberPosition.MEMBER
  });

  const allTransactions = useMemo(() => StorageService.getTransactions(), [members]);

  // Listen for global member selection events from Layout search bar
  React.useEffect(() => {
    const handleSelectMemberEvent = (e: any) => {
      const { memberId, member, action } = e.detail || {};
      if (action === 'open_enrollment') {
        handleOpenAddModal();
        return;
      }
      if (member) {
        setSelectedMember(member);
        setSearchTerm(member.name);
      } else if (memberId) {
        const found = members.find(m => m.id === memberId || m.memberId === memberId);
        if (found) {
          setSelectedMember(found);
          setSearchTerm(found.name);
        }
      }
    };

    window.addEventListener('saccora:select-member', handleSelectMemberEvent);
    return () => window.removeEventListener('saccora:select-member', handleSelectMemberEvent);
  }, [members]);

  // Compute directory metrics
  const allLoans = useMemo(() => StorageService.getLoans(), [members]);
  const directoryStats = useMemo(() => {
    const total = members.length;
    const active = members.filter(m => m.status === MemberStatus.ACTIVE).length;
    const defaulting = members.filter(m => m.status === MemberStatus.DEFAULTING).length;
    const totalSavings = members.reduce((acc, m) => acc + m.totalSavings, 0);
    const totalInterestEarned = members.reduce((acc, m) => {
      return acc + FinanceEngine.calculateMemberInterestEarned(m, members, allLoans, allTransactions);
    }, 0);
    return { total, active, defaulting, totalSavings, totalInterestEarned };
  }, [members, allLoans, allTransactions]);

  const filteredMembers = members.filter(m => {
    const matchesSearch = m.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         m.memberId.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || m.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Calculate heuristic trust score matching AI Forecast values
  const getStaticTrustScore = (m: Member) => {
    let score = 75; // base score
    if (m.totalSavings > 1500) score += 10;
    else if (m.totalSavings > 500) score += 5;
    if (m.outstandingBalance > 0) {
      const ratio = m.outstandingBalance / (m.totalSavings || 1);
      if (ratio > 1.5) score -= 15;
      else if (ratio < 0.8) score += 5;
    } else {
      score += 10;
    }
    if (m.status === MemberStatus.ACTIVE) score += 5;
    if (m.status === MemberStatus.DEFAULTING) score -= 30;
    
    const normalized = Math.min(850, Math.max(300, 300 + (score * 5.5)));
    return Math.round(normalized);
  };

  const generateMockId = () => {
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const randomPin = Math.floor(100000 + Math.random() * 900000).toString();
    const year = new Date().getFullYear();
    setFormData(prev => ({ 
      ...prev, 
      memberId: `CF${year}${randomNum}`,
      loginCode: randomPin
    }));
  };

  const handleOpenAddModal = () => {
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const randomPin = Math.floor(100000 + Math.random() * 900000).toString();
    const year = new Date().getFullYear();
    setFormData({
      name: '',
      memberId: `CF${year}${randomNum}`,
      phone: '',
      status: MemberStatus.ACTIVE,
      loginCode: randomPin,
      position: MemberPosition.MEMBER
    });
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newMember: Member = {
      id: generateUUID(),
      name: formData.name,
      memberId: formData.memberId,
      phone: formData.phone,
      status: formData.status,
      loginCode: formData.loginCode || Math.floor(100000 + Math.random() * 900000).toString(),
      position: formData.position || MemberPosition.MEMBER,
      joinDate: new Date().toISOString(),
      totalSavings: 0,
      totalLoans: 0,
      outstandingBalance: 0
    };
    StorageService.saveMembers([...members, newMember]);
    setFormData({ name: '', memberId: '', phone: '', status: MemberStatus.ACTIVE, loginCode: '', position: MemberPosition.MEMBER });
    setShowModal(false);
    onRefresh();
  };

  const handleIssueFine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember || !fineAmount) return;

    const amount = parseFloat(fineAmount);
    const transaction = FinanceEngine.createTransaction(
      selectedMember.id,
      TransactionType.FINE,
      amount,
      fineNote,
      selectedMember.outstandingBalance,
      undefined,
      fineDueDate || undefined
    );

    StorageService.saveTransactions([...allTransactions, transaction]);
    
    // Fines increase outstanding balance
    const updatedMembers = members.map(m => {
      if (m.id === selectedMember.id) {
        return { ...m, outstandingBalance: m.outstandingBalance + amount };
      }
      return m;
    });
    StorageService.saveMembers(updatedMembers);
    
    setFineAmount('');
    setFineDueDate('');
    setShowFineModal(false);
    onRefresh();
    alert('Fine successfully registered against member balance.');
  };

  const deleteMember = (id: string) => {
    if (confirm('Are you sure you want to permanently remove this member? This action is irreversible.')) {
      StorageService.saveMembers(members.filter(m => m.id !== id));
      onRefresh();
    }
  };

  const handleUpdatePosition = (pos: MemberPosition) => {
    if (!selectedMember) return;
    const updatedMember = { ...selectedMember, position: pos };
    const updatedMembers = members.map(m => m.id === selectedMember.id ? updatedMember : m);
    StorageService.saveMembers(updatedMembers);
    setSelectedMember(updatedMember);
    onRefresh();
  };

  const formatter = {
    format: (val: number) => StorageService.formatCurrency(val)
  };

  // Render individual member view
  if (selectedMember && !showFineModal) {
    const memberTx = allTransactions
      .filter(t => t.memberId === selectedMember.id)
      .sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const score = getStaticTrustScore(selectedMember);

    return (
      <div className="space-y-8 animate-in slide-in-from-right duration-500">
        {/* Back Button */}
        <div>
          <button 
            onClick={() => setSelectedMember(null)}
            className="flex items-center text-xs font-bold uppercase tracking-wider text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 px-4 py-2.5 rounded-xl shadow-sm"
          >
            <ArrowLeft size={16} className="mr-2" />
            <span>Return to Directory</span>
          </button>
        </div>

        {/* Member Profile Banner */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-8 rounded-3xl shadow-xl relative overflow-hidden flex flex-col justify-between">
              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-emerald-500/5 to-transparent rounded-full -mr-6 -mt-6"></div>
              
              <div className="text-center space-y-4">
                <div className="relative inline-block">
                  <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-emerald-500 to-teal-500 text-white flex items-center justify-center text-4xl font-extrabold shadow-lg mx-auto border-4 border-white dark:border-slate-900">
                    {selectedMember.name.charAt(0).toUpperCase()}
                  </div>
                  <span className={`absolute bottom-1 right-2 w-4 h-4 rounded-full border-2 border-white dark:border-slate-900 ${
                    selectedMember.status === MemberStatus.ACTIVE ? 'bg-emerald-500' : 'bg-rose-500'
                  }`}></span>
                </div>

                <div>
                  <h2 className="text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight">{selectedMember.name}</h2>
                  <p className="text-xs font-mono font-bold text-slate-400 tracking-wider mt-1">{selectedMember.memberId}</p>
                </div>

                <div className="flex justify-center items-center gap-2">
                  <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                    selectedMember.status === MemberStatus.ACTIVE 
                      ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' 
                      : 'bg-rose-500/10 text-rose-500 border-rose-500/20'
                  }`}>
                    {selectedMember.status}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenEditModal(selectedMember);
                    }}
                    className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 hover:bg-amber-500/20 transition-all flex items-center space-x-1 cursor-pointer"
                    title="Edit Member Information"
                  >
                    <Edit size={12} />
                    <span>Edit Profile</span>
                  </button>
                </div>
              </div>

              <div className="space-y-4 pt-6 border-t border-slate-100 dark:border-slate-800 mt-6">
                
                {/* Governance Role & System Position */}
                <div className="p-3.5 bg-slate-50 dark:bg-slate-950/80 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
                      <ShieldCheck size={13} className="text-emerald-500" />
                      <span>Governance Position</span>
                    </span>
                    <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                      selectedMember.position === MemberPosition.CHAIR ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' :
                      selectedMember.position === MemberPosition.TREASURER ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20' :
                      selectedMember.position === MemberPosition.SECRETARY ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20' :
                      selectedMember.position === MemberPosition.AUDITOR ? 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20' :
                      'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}>
                      {selectedMember.position === MemberPosition.CHAIR ? 'Chair / Admin' :
                       selectedMember.position === MemberPosition.TREASURER ? 'Treasurer' :
                       selectedMember.position === MemberPosition.SECRETARY ? 'Secretary' :
                       selectedMember.position === MemberPosition.AUDITOR ? 'Auditor' : 'Standard Member'}
                    </span>
                  </div>
                  <select
                    className="w-full font-bold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-1.5 outline-none text-xs focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                    value={selectedMember.position || MemberPosition.MEMBER}
                    onChange={(e) => handleUpdatePosition(e.target.value as MemberPosition)}
                  >
                    <option value={MemberPosition.MEMBER}>Standard Member (Basic Ledger)</option>
                    <option value={MemberPosition.CHAIR}>Chairperson / Admin (Full Console Access)</option>
                    <option value={MemberPosition.TREASURER}>Treasurer (Financial Auditing)</option>
                    <option value={MemberPosition.SECRETARY}>Secretary (Member Records)</option>
                    <option value={MemberPosition.AUDITOR}>Auditor (Governance Auditing)</option>
                  </select>
                </div>

                {/* Confidential Security PIN Section */}
                {selectedMember.loginCode && (
                  <div className="p-3.5 bg-indigo-50/50 dark:bg-indigo-950/20 rounded-2xl border border-indigo-100/80 dark:border-indigo-900/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-950 dark:text-indigo-300 flex items-center gap-1.5">
                        <Lock size={12} className="text-indigo-500" />
                        <span>Security Login PIN</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowPin(!showPin)}
                        className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 flex items-center gap-1 cursor-pointer transition-colors bg-white dark:bg-slate-900 px-2 py-0.5 rounded-lg border border-indigo-200/60 dark:border-indigo-800/60"
                      >
                        {showPin ? (
                          <>
                            <EyeOff size={11} />
                            <span>Hide</span>
                          </>
                        ) : (
                          <>
                            <Eye size={11} />
                            <span>Reveal PIN</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex items-center justify-between bg-white dark:bg-slate-900 px-3 py-2 rounded-xl border border-indigo-100 dark:border-indigo-900/50">
                      <span className="font-mono font-black text-sm tracking-widest text-indigo-600 dark:text-indigo-400">
                        {showPin ? selectedMember.loginCode : '••••••'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedMember.loginCode) {
                            navigator.clipboard.writeText(selectedMember.loginCode);
                            setCopiedPin(true);
                            setTimeout(() => setCopiedPin(false), 2000);
                          }
                        }}
                        className="text-[10px] font-bold text-slate-500 hover:text-indigo-600 flex items-center gap-1 px-2 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
                        title="Copy PIN to clipboard"
                      >
                        {copiedPin ? (
                          <span className="text-emerald-500 flex items-center gap-1 text-[10px] font-bold">
                            <Check size={11} /> Copied
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-[10px]">
                            <Copy size={11} /> Copy PIN
                          </span>
                        )}
                      </button>
                    </div>
                    <p className="text-[9px] text-slate-400 dark:text-slate-500 leading-tight">
                      Privately stored credential. Only accessible inside this individual ledger.
                    </p>
                  </div>
                )}

                {/* Profile Details List */}
                <div className="space-y-2.5 pt-2">
                  <div className="flex justify-between text-xs font-medium">
                    <span className="text-slate-400">Internal Trust Score</span>
                    <span className="font-bold text-emerald-500 font-mono">{score} / 850 (Prime)</span>
                  </div>
                  <div className="flex justify-between text-xs font-medium">
                    <span className="text-slate-400">Phone Connection</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300 font-mono">{selectedMember.phone}</span>
                  </div>
                  {selectedMember.email && (
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-slate-400">Email Address</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-300 truncate max-w-[170px]">{selectedMember.email}</span>
                    </div>
                  )}
                  {selectedMember.occupation && (
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-slate-400">Occupation / Trade</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">{selectedMember.occupation}</span>
                    </div>
                  )}
                  {selectedMember.nationalId && (
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-slate-400">National ID</span>
                      <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">{selectedMember.nationalId}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-xs font-medium">
                    <span className="text-slate-400">Enrolled Date</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {new Date(selectedMember.joinDate).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
                    </span>
                  </div>
                </div>

              </div>

              {/* Member Business ID Card */}
              <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center space-x-1.5">
                    <CreditCard size={14} className="text-indigo-500" />
                    <span>Member Business ID Card</span>
                  </span>
                </div>
                <MemberBusinessCard member={selectedMember} />
              </div>

              {/* Individual Ledger Actions & Danger Zone */}
              <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
                  Individual Ledger Actions
                </span>

                <div className="grid grid-cols-2 gap-2">
                  <button 
                    onClick={() => setShowFineModal(true)}
                    className="py-2.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/20 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-100 dark:border-rose-900/40 rounded-xl font-bold text-[11px] uppercase tracking-wider transition-all flex items-center justify-center space-x-1.5 shadow-sm active:scale-95"
                  >
                    <AlertTriangle size={13} />
                    <span>Levy Fine</span>
                  </button>

                  <button 
                    onClick={() => handleOpenEditModal(selectedMember)}
                    className="py-2.5 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/20 dark:hover:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-900/40 rounded-xl font-bold text-[11px] uppercase tracking-wider transition-all flex items-center justify-center space-x-1.5 shadow-sm active:scale-95"
                  >
                    <Edit size={13} />
                    <span>Edit Profile</span>
                  </button>
                </div>

                <button 
                  onClick={() => {
                    if (confirm(`Are you sure you want to permanently deregister ${selectedMember.name}? This will remove all account links and cannot be undone.`)) {
                      deleteMember(selectedMember.id);
                      setSelectedMember(null);
                    }
                  }}
                  className="w-full py-2.5 bg-slate-50 hover:bg-rose-50 dark:bg-slate-800/60 dark:hover:bg-rose-950/30 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200/60 dark:border-slate-800 hover:border-rose-200 dark:hover:border-rose-800 rounded-xl font-bold text-[11px] uppercase tracking-wider transition-all flex items-center justify-center space-x-1.5 active:scale-95 cursor-pointer"
                  title="Permanently remove this member profile"
                >
                  <Trash2 size={13} />
                  <span>Deregister Member Profile</span>
                </button>
              </div>
            </div>
          </div>

          {/* Member Ledger and Stats */}
          <div className="lg:col-span-2 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-gradient-to-br from-emerald-600 to-teal-600 p-5 rounded-3xl text-white shadow-xl flex items-center justify-between min-w-0">
                <div className="min-w-0 flex-1 pr-2">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-100/80 mb-1 truncate">Total Savings Pool</p>
                  <AutoFitText 
                    text={formatter.format(selectedMember.totalSavings)} 
                    className="text-white" 
                    minFontSizeRem={0.8} 
                    maxFontSizeRem={1.4} 
                  />
                </div>
                <div className="bg-white/10 p-2.5 rounded-2xl shrink-0">
                  <Receipt size={20} />
                </div>
              </div>

              <div className="bg-gradient-to-br from-indigo-600 to-sky-600 p-5 rounded-3xl text-white shadow-xl flex items-center justify-between min-w-0">
                <div className="min-w-0 flex-1 pr-2">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-indigo-100/80 mb-1 truncate">Interest Earned</p>
                  <AutoFitText 
                    text={formatter.format(FinanceEngine.calculateMemberInterestEarned(selectedMember, members, allLoans, allTransactions))} 
                    className="text-white" 
                    minFontSizeRem={0.8} 
                    maxFontSizeRem={1.4} 
                  />
                </div>
                <div className="bg-white/10 p-2.5 rounded-2xl shrink-0">
                  <TrendingUp size={20} />
                </div>
              </div>

              <div 
                onClick={() => setShowSubLoansModal(true)}
                className="bg-gradient-to-br from-rose-600 to-orange-600 p-5 rounded-3xl text-white shadow-xl flex items-center justify-between cursor-pointer hover:scale-[1.02] hover:shadow-2xl transition-all relative group min-w-0"
                title="Click to view consolidated loan exposure & sub-loans track list"
              >
                <div className="min-w-0 flex-1 pr-2">
                  <div className="flex items-center space-x-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-rose-100/80 truncate">Outstanding Debt</p>
                    <span className="text-[8px] bg-white/20 text-white font-black px-1.5 py-0.5 rounded-full uppercase tracking-wider shrink-0">
                      Track
                    </span>
                  </div>
                  <div className="mt-1">
                    <AutoFitText 
                      text={formatter.format(selectedMember.outstandingBalance)} 
                      className="text-white" 
                      minFontSizeRem={0.8} 
                      maxFontSizeRem={1.4} 
                    />
                  </div>
                </div>
                <div className="bg-white/10 p-2.5 rounded-2xl shrink-0 group-hover:bg-white/20 transition-colors">
                  <AlertCircle size={20} />
                </div>
              </div>
            </div>

            {/* Micro ledger */}
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl shadow-xl overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h3 className="font-bold text-slate-800 dark:text-slate-100 flex items-center text-base">
                  <Receipt size={18} className="mr-2 text-emerald-500" />
                  Personal Ledger Records
                </h3>
                <div className="flex items-center space-x-3">
                  <span className="text-xs text-slate-400 font-semibold">{memberTx.length} records</span>
                  <button
                    onClick={() => {
                      const memberLoans = StorageService.getLoans().filter(l => l.memberId === selectedMember.id);
                      const symbol = StorageService.getCurrencySymbol();
                      PDFGeneratorService.exportMemberIndividualStatementPDF(
                        selectedMember,
                        memberLoans,
                        memberTx,
                        symbol
                      );
                    }}
                    className="px-3 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold rounded-xl shadow flex items-center space-x-1.5 transition-all active:scale-95 shrink-0"
                  >
                    <FileText size={14} />
                    <span>Export Statement PDF</span>
                  </button>
                </div>
              </div>

              <div className="max-h-[450px] overflow-y-auto overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800 text-slate-400 dark:text-slate-500 text-[10px] font-bold uppercase tracking-widest">
                    <tr>
                      <th className="px-6 py-4">Transaction Date</th>
                      <th className="px-6 py-4">Event Description</th>
                      <th className="px-6 py-4 text-right">Accounting Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {memberTx.map(t => (
                      <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="px-6 py-4 text-xs font-mono text-slate-500 dark:text-slate-400">
                          {new Date(t.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{t.description}</p>
                          <span className={`text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded mt-1.5 inline-block ${
                            t.type === TransactionType.SAVINGS ? 'bg-emerald-500/10 text-emerald-500' :
                            t.type === TransactionType.FINE ? 'bg-rose-500/10 text-rose-500' : 'bg-blue-500/10 text-blue-500'
                          }`}>
                            {t.type}
                          </span>
                        </td>
                        <td className={`px-6 py-4 text-right text-sm font-extrabold ${
                          t.type === TransactionType.SAVINGS || t.type === TransactionType.LOAN_REPAYMENT 
                            ? 'text-emerald-500' 
                            : 'text-rose-500'
                        }`}>
                          {t.type === TransactionType.SAVINGS || t.type === TransactionType.LOAN_REPAYMENT ? '+' : '-'}
                          {formatter.format(t.amount)}
                        </td>
                      </tr>
                    ))}
                    {memberTx.length === 0 && (
                      <tr>
                        <td colSpan={3} className="px-6 py-16 text-center text-slate-400 dark:text-slate-600 text-sm italic">
                          No accounting interactions registered under this account ledger.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Top Banner layout */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-teal-950 p-8 rounded-3xl border border-slate-700/50 shadow-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 relative overflow-hidden text-white">
        <div className="absolute top-0 right-0 w-80 h-80 bg-teal-500/10 rounded-full blur-3xl pointer-events-none"></div>
        
        <div className="space-y-2">
          <div className="flex items-center space-x-2 text-teal-400 font-bold uppercase tracking-widest text-xs">
            <Users size={16} />
            <span>Coop Directory Hub</span>
          </div>
          <h1 className="text-3xl font-black tracking-tight">Member Registry</h1>
          <p className="text-slate-300 max-w-xl text-sm leading-relaxed">
            Administer individual credit score trust profiles, record behavioral fines, and inspect independent ledger histories.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button 
            onClick={() => PDFGeneratorService.exportAllMembersBusinessCardsPDF(filteredMembers)}
            className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-3.5 rounded-2xl font-extrabold flex items-center justify-center space-x-2 shadow-lg transition-transform hover:scale-[1.02] border border-indigo-400/40"
            title="Export printable business cards for all members in 10-per-page A4 layout"
          >
            <CreditCard size={18} />
            <span>Export All Member Cards (PDF)</span>
          </button>

          <button 
            onClick={() => setShowCardsModal(true)}
            className="bg-slate-800 hover:bg-slate-700 text-white px-4 py-3.5 rounded-2xl font-extrabold flex items-center justify-center space-x-2 shadow-md transition-transform hover:scale-[1.02] border border-slate-700"
            title="View live business cards gallery"
          >
            <Printer size={18} />
            <span>ID Cards Gallery</span>
          </button>

          <button 
            onClick={handleOpenAddModal}
            className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-5 py-3.5 rounded-2xl font-extrabold flex items-center justify-center space-x-2 shadow-lg transition-transform hover:scale-[1.02] border border-emerald-400"
          >
            <Plus size={18} />
            <span>Enroll New Member</span>
          </button>
        </div>
      </div>

      {/* Directory Metrics Mini Blocks */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 rounded-2xl shadow-md hover:shadow-lg transition-all flex flex-col justify-between h-full min-w-0">
          <div className="flex items-center justify-between space-x-2">
            <span className="text-xs sm:text-[13px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">Total Registry</span>
            <div className="w-2.5 h-2.5 rounded-full bg-slate-500 shrink-0"></div>
          </div>
          <div className="mt-2.5 min-w-0">
            <AutoFitText 
              text={directoryStats.total} 
              className="text-slate-900 dark:text-white" 
              minFontSizeRem={1.0} 
              maxFontSizeRem={2.2} 
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 rounded-2xl shadow-md hover:shadow-lg transition-all flex flex-col justify-between h-full min-w-0">
          <div className="flex items-center justify-between space-x-2">
            <span className="text-xs sm:text-[13px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Active Duty</span>
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0"></div>
          </div>
          <div className="mt-2.5 min-w-0">
            <AutoFitText 
              text={directoryStats.active} 
              className="text-emerald-600 dark:text-emerald-400" 
              minFontSizeRem={1.0} 
              maxFontSizeRem={2.2} 
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 rounded-2xl shadow-md hover:shadow-lg transition-all flex flex-col justify-between h-full min-w-0">
          <div className="flex items-center justify-between space-x-2">
            <span className="text-xs sm:text-[13px] font-extrabold uppercase tracking-wider text-rose-700 dark:text-rose-400">Defaulting Risk</span>
            <div className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0"></div>
          </div>
          <div className="mt-2.5 min-w-0">
            <AutoFitText 
              text={directoryStats.defaulting} 
              className="text-rose-600 dark:text-rose-400" 
              minFontSizeRem={1.0} 
              maxFontSizeRem={2.2} 
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 rounded-2xl shadow-md hover:shadow-lg transition-all flex flex-col justify-between h-full min-w-0">
          <div className="flex items-center justify-between space-x-2">
            <span className="text-xs sm:text-[13px] font-extrabold uppercase tracking-wider text-teal-700 dark:text-teal-400">Total Group Assets</span>
            <div className="w-2.5 h-2.5 rounded-full bg-teal-500 shrink-0"></div>
          </div>
          <div className="mt-2.5 min-w-0">
            <AutoFitText 
              text={formatter.format(directoryStats.totalSavings)} 
              className="text-slate-900 dark:text-white" 
              minFontSizeRem={0.7} 
              maxFontSizeRem={1.5} 
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 rounded-2xl shadow-md hover:shadow-lg transition-all flex flex-col justify-between h-full col-span-2 sm:col-span-1 lg:col-span-1 min-w-0">
          <div className="flex items-center justify-between space-x-2">
            <span className="text-xs sm:text-[13px] font-extrabold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">Member Interest Yield</span>
            <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 shrink-0"></div>
          </div>
          <div className="mt-2.5 min-w-0">
            <AutoFitText 
              text={formatter.format(directoryStats.totalInterestEarned)} 
              className="text-indigo-600 dark:text-indigo-400" 
              minFontSizeRem={0.7} 
              maxFontSizeRem={1.5} 
            />
          </div>
        </div>
      </div>

      {/* Database control panel and table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl shadow-xl overflow-hidden">
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20 flex flex-col md:flex-row md:items-center gap-4">
          
          {/* Search box */}
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="Search directory by name, keyword, or identifier..."
              className="w-full pl-11 pr-4 py-3 bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-colors text-sm"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Filter Option */}
          <div className="flex items-center space-x-2.5 bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-2.5 shrink-0">
            <Filter size={16} className="text-slate-400" />
            <select
              className="bg-transparent text-xs font-bold text-slate-700 dark:text-slate-200 outline-none cursor-pointer uppercase tracking-wider"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Member Profiles</option>
              <option value={MemberStatus.ACTIVE}>Active Profiles</option>
              <option value={MemberStatus.INACTIVE}>Inactive Profiles</option>
              <option value={MemberStatus.DEFAULTING}>Defaulting Risks</option>
            </select>
          </div>
        </div>

        {/* Members registry table view */}
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-100/80 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 text-xs font-extrabold uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                <th className="px-6 py-4">Member Info & Details</th>
                <th className="px-6 py-4">Account Status</th>
                <th className="px-6 py-4">Trust Score</th>
                <th className="px-6 py-4">Savings Pool</th>
                <th className="px-6 py-4">Interest Earned</th>
                <th className="px-6 py-4">Liability Debt</th>
                <th className="px-6 py-4 text-right">Individual Ledger</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredMembers.map((member) => {
                const score = getStaticTrustScore(member);
                const memberInterest = FinanceEngine.calculateMemberInterestEarned(member, members, allLoans, allTransactions);
                const memberCode = member.memberId || member.loginCode || member.id;
                return (
                  <tr 
                    key={member.id} 
                    onClick={() => setSelectedMember(member)}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors group cursor-pointer"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center space-x-3.5">
                        <div 
                          className="w-11 h-11 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center font-extrabold group-hover:bg-gradient-to-tr group-hover:from-emerald-500 group-hover:to-teal-500 group-hover:text-white transition-all shadow-sm shrink-0"
                          title={`Open individual ledger for ${member.name}`}
                        >
                          {member.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p 
                            className="font-extrabold text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors text-base whitespace-nowrap"
                          >
                            {member.name}
                          </p>
                          <div className="mt-0.5">
                            <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap tracking-wide inline-block">
                              {memberCode}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider border ${
                        member.status === MemberStatus.ACTIVE ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' : 
                        member.status === MemberStatus.DEFAULTING ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20' : 
                        'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700/60'
                      }`}>
                        {member.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center space-x-2">
                        <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300">{score}</span>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                          score >= 720 ? 'bg-emerald-500/10 text-emerald-500' :
                          score >= 600 ? 'bg-blue-500/10 text-blue-500' : 'bg-amber-500/10 text-amber-500'
                        }`}>
                          {score >= 720 ? 'Prime' : score >= 600 ? 'Good' : 'Medium'}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                      {formatter.format(member.totalSavings)}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      +{formatter.format(memberInterest)}
                    </td>
                    <td 
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedMember(member);
                        setShowSubLoansModal(true);
                      }}
                      className="px-6 py-4 font-mono text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-rose-500 transition-colors"
                      title="Click to track member sub-loans & outstanding debt"
                    >
                      <div className="flex items-center space-x-1.5">
                        <span>{formatter.format(member.outstandingBalance)}</span>
                        <span className="text-[9px] bg-rose-500/10 text-rose-500 font-extrabold px-2 py-0.5 rounded-full border border-rose-500/20 group-hover:bg-rose-500 group-hover:text-white transition-all">
                          Track
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedMember(member);
                        }}
                        className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-emerald-500 hover:text-white dark:bg-slate-800 dark:hover:bg-emerald-600 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all border border-slate-200/80 dark:border-slate-700 shadow-sm active:scale-95 cursor-pointer"
                        title={`Open confidential accounting ledger for ${member.name}`}
                      >
                        <Receipt size={13} className="text-emerald-500 group-hover:text-white transition-colors" />
                        <span>Open Ledger</span>
                        <ChevronRight size={13} className="text-slate-400 group-hover:text-white group-hover:translate-x-0.5 transition-transform" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filteredMembers.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-16 text-center text-slate-400 dark:text-slate-500 italic">
                    No cooperative profiles matching the current filter filters found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Enrollment Form Dialog */}
      {showModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl sm:rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300 max-h-[92vh] flex flex-col">
            
            {/* Modal Header */}
            <div className="px-5 sm:px-6 py-4 sm:py-5 bg-gradient-to-r from-slate-900 via-slate-800 to-teal-950 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center text-white shrink-0">
              <div className="space-y-0.5 sm:space-y-1">
                <h2 className="text-base sm:text-lg font-black tracking-tight">Cooperative Enrollment</h2>
                <p className="text-[10px] text-teal-400 font-bold uppercase tracking-widest">Register New Ledger Identity</p>
              </div>
              <button 
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-white transition-colors bg-white/10 p-2 rounded-xl"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Member Full Name</label>
                <input 
                  type="text"
                  required
                  placeholder="e.g. Liam Anderson"
                  className="w-full px-3.5 sm:px-4 py-2.5 sm:py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-xl sm:rounded-2xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all text-sm font-medium"
                  value={formData.name}
                  onChange={e => setFormData({...formData, name: e.target.value})}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Member ID</label>
                    <button 
                      type="button"
                      onClick={generateMockId}
                      className="text-[10px] font-bold text-emerald-500 hover:text-emerald-400 underline uppercase"
                    >
                      Generate
                    </button>
                  </div>
                  <input 
                    type="text"
                    required
                    placeholder="CF2026####"
                    className="w-full px-3.5 sm:px-4 py-2.5 sm:py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-xl sm:rounded-2xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all text-sm font-mono font-bold"
                    value={formData.memberId}
                    onChange={e => setFormData({...formData, memberId: e.target.value})}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Phone Contact</label>
                  <input 
                    type="text"
                    required
                    placeholder="+1 555 0199"
                    className="w-full px-3.5 sm:px-4 py-2.5 sm:py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-xl sm:rounded-2xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all text-sm font-medium"
                    value={formData.phone}
                    onChange={e => setFormData({...formData, phone: e.target.value})}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Initial Status Code</label>
                <select 
                  className="w-full px-3.5 sm:px-4 py-2.5 sm:py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-xl sm:rounded-2xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all text-xs sm:text-sm font-semibold truncate"
                  value={formData.status}
                  onChange={e => setFormData({...formData, status: e.target.value as MemberStatus})}
                >
                  <option value={MemberStatus.ACTIVE}>Active / Operational</option>
                  <option value={MemberStatus.INACTIVE}>Inactive / Suspended</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">System Executive / Position</label>
                <select 
                  className="w-full px-3.5 sm:px-4 py-2.5 sm:py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-xl sm:rounded-2xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all text-xs sm:text-sm font-semibold truncate"
                  value={formData.position}
                  onChange={e => setFormData({...formData, position: e.target.value as MemberPosition})}
                >
                  <option value={MemberPosition.MEMBER}>Standard Member (No Console Management)</option>
                  <option value={MemberPosition.CHAIR}>Chairperson / Admin (Full Control)</option>
                  <option value={MemberPosition.TREASURER}>Treasurer (Financial Ledger & Savings)</option>
                  <option value={MemberPosition.SECRETARY}>Secretary (Member Records & Group)</option>
                  <option value={MemberPosition.AUDITOR}>Auditor (Read-Only Auditing)</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Unique Login PIN / Code</label>
                  <button 
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, loginCode: Math.floor(100000 + Math.random() * 900000).toString() }))}
                    className="text-[10px] font-bold text-indigo-500 hover:text-indigo-400 underline uppercase"
                  >
                    Regenerate
                  </button>
                </div>
                <input 
                  type="text"
                  required
                  placeholder="6-digit PIN"
                  className="w-full px-3.5 sm:px-4 py-2.5 sm:py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-xl sm:rounded-2xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all text-sm font-mono font-bold"
                  value={formData.loginCode}
                  onChange={e => setFormData({...formData, loginCode: e.target.value})}
                />
              </div>

              <div className="bg-slate-50 dark:bg-slate-950 p-3.5 sm:p-4 rounded-xl sm:rounded-2xl border border-slate-100 dark:border-slate-800/80 flex items-start space-x-2">
                <Info size={14} className="text-emerald-500 shrink-0 mt-0.5" />
                <span className="text-[10px] text-slate-400 leading-snug">
                  Enrolling initializes their savings pool at $0.00. Members can deposit immediately from the Savings console.
                </span>
              </div>

              <button 
                type="submit" 
                className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold py-3 sm:py-3.5 rounded-xl sm:rounded-2xl shadow-lg transition-transform hover:scale-[1.01] active:scale-95 text-xs uppercase tracking-wider"
              >
                Complete Registration
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Fine Issuance Modal */}
      {showFineModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
            
            <div className="px-6 py-5 bg-gradient-to-r from-slate-900 via-slate-800 to-rose-950 text-white border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <div className="space-y-0.5">
                <h2 className="text-base font-black tracking-tight">Levy Disciplinary Fine</h2>
                <p className="text-[9px] text-rose-400 font-bold uppercase tracking-widest">Cooperative Regulatory Protocol</p>
              </div>
              <button 
                onClick={() => setShowFineModal(false)}
                className="text-slate-400 hover:text-white transition-colors bg-white/10 p-2 rounded-xl"
              >
                <CloseIcon size={16} />
              </button>
            </div>

            <form onSubmit={handleIssueFine} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Disciplinary Charge ($)</label>
                <input 
                  type="number"
                  required
                  autoFocus
                  placeholder="0.00"
                  className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-rose-500 outline-none text-2xl font-black transition-all"
                  value={fineAmount}
                  onChange={e => setFineAmount(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Compliance Target Date</label>
                <div className="relative">
                  <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
                  <input 
                    type="date"
                    className="w-full pl-11 pr-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-rose-500 outline-none transition-all text-xs font-semibold"
                    value={fineDueDate}
                    onChange={e => setFineDueDate(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Regulatory Violation Reason</label>
                <select 
                  className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-rose-500 outline-none transition-all text-xs font-semibold"
                  value={fineNote}
                  onChange={e => setFineNote(e.target.value)}
                >
                  <option value="Late attendance fine">Late attendance fine</option>
                  <option value="Missed savings period fine">Missed savings period fine</option>
                  <option value="Incomplete repayment fine">Late repayment fine</option>
                  <option value="Behavioral penalty">Behavioral penalty</option>
                </select>
              </div>

              <div className="bg-rose-50/50 dark:bg-rose-950/10 border border-rose-100/50 dark:border-rose-900/20 p-3 rounded-2xl">
                <p className="text-[10px] text-rose-600 dark:text-rose-400 leading-normal italic">
                  Note: Levy additions directly increment the outstanding debit liability ledger of the member profile.
                </p>
              </div>

              <button 
                type="submit" 
                className="w-full bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-extrabold py-3.5 rounded-2xl shadow-lg transition-transform hover:scale-[1.01] text-xs uppercase tracking-wider mt-4"
              >
                Levy Fine
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Batch Member Business Cards Gallery Modal */}
      {showCardsModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-6xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
            
            {/* Modal Header */}
            <div className="px-6 py-5 bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 border-b border-slate-800 text-white flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shrink-0">
              <div className="space-y-1">
                <div className="flex items-center space-x-2 text-indigo-400 font-bold uppercase tracking-widest text-xs">
                  <CreditCard size={16} />
                  <span>Credential Registry Hub</span>
                </div>
                <h2 className="text-xl font-black tracking-tight">Member Business ID Cards Gallery</h2>
                <p className="text-xs text-slate-300">
                  Showing business-card formatted credentials for {filteredMembers.length} enrolled members.
                </p>
              </div>

              <div className="flex items-center space-x-3 w-full sm:w-auto justify-end">
                <button
                  onClick={() => PDFGeneratorService.exportAllMembersBusinessCardsPDF(filteredMembers)}
                  className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-2xl text-xs font-black shadow-lg flex items-center space-x-2 transition-transform hover:scale-105 border border-emerald-400"
                >
                  <CreditCard size={16} />
                  <span>Export All Cards (PDF)</span>
                </button>

                <button
                  onClick={() => setShowCardsModal(false)}
                  className="text-slate-400 hover:text-white transition-colors bg-white/10 p-2.5 rounded-xl"
                  title="Close Gallery"
                >
                  <CloseIcon size={20} />
                </button>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="p-4 bg-slate-50 dark:bg-slate-850/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  type="text"
                  placeholder="Filter cards by member name or ID..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 font-mono">
                {filteredMembers.length} Cards Prepared
              </span>
            </div>

            {/* Gallery Grid Area */}
            <div className="p-6 overflow-y-auto flex-1 bg-slate-100/50 dark:bg-slate-950/50">
              {filteredMembers.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredMembers.map((member) => (
                    <div key={member.id} className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md transition-shadow">
                      <MemberBusinessCard member={member} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-20 text-slate-400 space-y-2">
                  <CreditCard size={40} className="mx-auto opacity-30" />
                  <p className="font-bold text-sm">No member business cards found matching search criteria.</p>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center shrink-0">
              <span className="text-xs text-slate-400 font-medium">
                Tip: Click "Export All Cards (PDF)" to generate an A4 sheet with 10 business cards per page and cutting guidelines.
              </span>
              <button
                onClick={() => setShowCardsModal(false)}
                className="px-4 py-2 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold rounded-xl"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUB-LOANS TRACK LIST POPUP MODAL */}
      {showSubLoansModal && selectedMember && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl w-full max-w-5xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl relative animate-in zoom-in-95 duration-300">
            <div className="flex justify-between items-center mb-6 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center space-x-3">
                <div className="bg-rose-500/10 p-2.5 rounded-2xl text-rose-500 border border-rose-500/20">
                  <AlertCircle size={22} />
                </div>
                <div>
                  <h3 className="font-extrabold text-lg text-slate-800 dark:text-white">
                    Consolidated Loan Exposure & Track List
                  </h3>
                  <p className="text-xs text-slate-400 font-medium">
                    Profile: {selectedMember.name} ({selectedMember.memberId})
                  </p>
                </div>
              </div>

              <button 
                onClick={() => setShowSubLoansModal(false)}
                className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-white bg-slate-100 dark:bg-slate-800 rounded-xl transition-colors"
              >
                <CloseIcon size={20} />
              </button>
            </div>

            <MemberSubLoansTrackList 
              member={selectedMember} 
              loans={allLoans} 
              onRefresh={onRefresh} 
            />
          </div>
        </div>
      )}

      {/* EDIT MEMBER DETAILS MODAL */}
      {showEditMemberModal && editingMember && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl w-full max-w-xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
            
            <div className="px-6 py-5 bg-gradient-to-r from-slate-900 via-amber-950 to-slate-900 text-white border-b border-amber-900/40 flex justify-between items-center">
              <div>
                <h3 className="text-base font-black tracking-tight flex items-center gap-2">
                  <Edit size={18} className="text-amber-400" />
                  Edit Member Details
                </h3>
                <p className="text-[10px] text-amber-300 font-bold uppercase tracking-widest">
                  Update Member Profile & Contact Information
                </p>
              </div>
              <button 
                onClick={() => setShowEditMemberModal(false)}
                className="text-slate-400 hover:text-white bg-white/10 p-2 rounded-xl"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveMemberEdits} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Full Legal Name
                  </label>
                  <input 
                    type="text"
                    required
                    className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-amber-500 outline-none text-xs font-semibold"
                    value={editFormData.name}
                    onChange={e => setEditFormData({ ...editFormData, name: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Phone Number
                  </label>
                  <input 
                    type="text"
                    required
                    className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-amber-500 outline-none text-xs font-semibold"
                    value={editFormData.phone}
                    onChange={e => setEditFormData({ ...editFormData, phone: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Email Address
                  </label>
                  <input 
                    type="email"
                    className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-amber-500 outline-none text-xs font-semibold"
                    value={editFormData.email}
                    onChange={e => setEditFormData({ ...editFormData, email: e.target.value })}
                    placeholder="member@coop.org"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                    National ID / Passport Number
                  </label>
                  <input 
                    type="text"
                    className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-amber-500 outline-none text-xs font-semibold"
                    value={editFormData.nationalId}
                    onChange={e => setEditFormData({ ...editFormData, nationalId: e.target.value })}
                    placeholder="ID Number"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Occupation / Trade
                  </label>
                  <input 
                    type="text"
                    className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-amber-500 outline-none text-xs font-semibold"
                    value={editFormData.occupation}
                    onChange={e => setEditFormData({ ...editFormData, occupation: e.target.value })}
                    placeholder="Trader, Farmer, Civil Servant"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Login PIN / Code
                  </label>
                  <input 
                    type="text"
                    required
                    className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-amber-500 outline-none text-xs font-mono font-bold"
                    value={editFormData.loginCode}
                    onChange={e => setEditFormData({ ...editFormData, loginCode: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Membership Status
                  </label>
                  <select
                    className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-amber-500 outline-none text-xs font-semibold"
                    value={editFormData.status}
                    onChange={e => setEditFormData({ ...editFormData, status: e.target.value as MemberStatus })}
                  >
                    <option value={MemberStatus.ACTIVE}>Active</option>
                    <option value={MemberStatus.DEFAULTING}>Defaulting</option>
                    <option value={MemberStatus.INACTIVE}>Inactive</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                    System Position
                  </label>
                  <select
                    className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-amber-500 outline-none text-xs font-semibold"
                    value={editFormData.position}
                    onChange={e => setEditFormData({ ...editFormData, position: e.target.value as MemberPosition })}
                  >
                    <option value={MemberPosition.MEMBER}>Standard Member</option>
                    <option value={MemberPosition.CHAIR}>Chairperson / Admin</option>
                    <option value={MemberPosition.TREASURER}>Treasurer</option>
                    <option value={MemberPosition.SECRETARY}>Secretary</option>
                    <option value={MemberPosition.AUDITOR}>Auditor</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Residential / Business Address
                </label>
                <input 
                  type="text"
                  className="w-full px-4 py-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-amber-500 outline-none text-xs font-semibold"
                  value={editFormData.address}
                  onChange={e => setEditFormData({ ...editFormData, address: e.target.value })}
                  placeholder="Street, District, Location"
                />
              </div>

              <div className="flex space-x-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button 
                  type="button" 
                  onClick={() => setShowEditMemberModal(false)}
                  className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold rounded-2xl text-xs uppercase"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="flex-1 py-3 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white font-extrabold rounded-2xl text-xs uppercase shadow-md transition-all"
                >
                  Save Member Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default MemberManager;
