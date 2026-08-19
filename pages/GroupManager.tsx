import React, { useState, useMemo } from 'react';
import { 
  Users, 
  Plus, 
  Search, 
  FolderPlus, 
  Calendar, 
  DollarSign, 
  TrendingUp, 
  Award, 
  ChevronRight, 
  Info, 
  UserPlus, 
  Trash2, 
  Activity, 
  Briefcase, 
  Coins, 
  UsersRound,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  CreditCard
} from 'lucide-react';
import { Member, Group, TransactionType } from '../types';
import { AutoFitText } from '../components/AutoFitText';
import { StorageService, generateUUID } from '../services/storage';
import { FinanceEngine } from '../services/finance';
import { PDFGeneratorService } from '../services/pdfGenerator';

interface GroupManagerProps {
  members: Member[];
  onRefresh: () => void;
}

const GroupManager: React.FC<GroupManagerProps> = ({ members, onRefresh }) => {
  const [groups, setGroups] = useState<Group[]>(() => {
    const activeSaccoId = StorageService.getSaccoId();
    return StorageService.getGroups().filter(g => g.saccoId === activeSaccoId || !g.saccoId);
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isBulkPosting, setIsBulkPosting] = useState(false);

  // Form states for creating a group
  const [groupForm, setGroupForm] = useState({
    name: '',
    code: '',
    description: '',
    meetingCycle: 'WEEKLY' as 'WEEKLY' | 'MONTHLY',
    meetingDay: 'Monday',
    contributionTarget: '20'
  });

  // Assign member states
  const [memberToAssign, setMemberToAssign] = useState('');

  // Bulk Savings Posting states
  const [bulkAmount, setBulkAmount] = useState('');
  const [bulkDescription, setBulkDescription] = useState('Bulk Solidarity Group Deposit');

  const formatter = {
    format: (val: number) => StorageService.formatCurrency(val)
  };

  // Refresh groups when storage updates
  const refreshGroupsList = () => {
    const activeSaccoId = StorageService.getSaccoId();
    setGroups(StorageService.getGroups().filter(g => g.saccoId === activeSaccoId || !g.saccoId));
  };

  // Pre-populate mock group code
  const generateGroupCode = () => {
    const rand = Math.floor(100 + Math.random() * 900);
    setGroupForm(prev => ({ ...prev, code: `GP-SR-${rand}` }));
  };

  // Create group handler
  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupForm.name || !groupForm.code) return;

    const activeSaccoId = StorageService.getSaccoId();
    const newGroup: Group = {
      id: generateUUID(),
      name: groupForm.name,
      code: groupForm.code,
      description: groupForm.description || 'Community solidarity group',
      meetingCycle: groupForm.meetingCycle,
      meetingDay: groupForm.meetingDay,
      contributionTarget: parseFloat(groupForm.contributionTarget) || 0,
      createdDate: new Date().toISOString(),
      saccoId: activeSaccoId
    };

    const allGroups = StorageService.getGroups();
    const updatedGroups = [...allGroups, newGroup];
    StorageService.saveGroups(updatedGroups);
    setGroups(updatedGroups.filter(g => g.saccoId === activeSaccoId || !g.saccoId));
    setShowCreateModal(false);
    setGroupForm({
      name: '',
      code: '',
      description: '',
      meetingCycle: 'WEEKLY',
      meetingDay: 'Monday',
      contributionTarget: '20'
    });
    alert(`Solidarity Group "${newGroup.name}" has been established successfully.`);
  };

  // Delete group handler
  const handleDeleteGroup = (groupId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this group? Members assigned to this group will be unassigned.')) return;

    // Unassign members
    const updatedMembers = members.map(m => {
      if (m.groupId === groupId) {
        return { ...m, groupId: undefined };
      }
      return m;
    });
    StorageService.saveMembers(updatedMembers);

    // Delete group
    const activeSaccoId = StorageService.getSaccoId();
    const allGroups = StorageService.getGroups();
    const updatedGroups = allGroups.filter(g => g.id !== groupId);
    StorageService.saveGroups(updatedGroups);
    setGroups(updatedGroups.filter(g => g.saccoId === activeSaccoId || !g.saccoId));
    if (selectedGroupId === groupId) {
      setSelectedGroupId(null);
    }
    onRefresh();
    alert('Group removed successfully.');
  };

  // Assign member handler
  const handleAssignMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroupId || !memberToAssign) return;

    const updatedMembers = members.map(m => {
      if (m.id === memberToAssign) {
        return { ...m, groupId: selectedGroupId };
      }
      return m;
    });

    StorageService.saveMembers(updatedMembers);
    setMemberToAssign('');
    onRefresh();
    alert('Member assigned to solidarity circle successfully.');
  };

  // Unassign member handler
  const handleUnassignMember = (memberId: string) => {
    if (!confirm('Remove member from this solidarity circle?')) return;

    const updatedMembers = members.map(m => {
      if (m.id === memberId) {
        return { ...m, groupId: undefined };
      }
      return m;
    });

    StorageService.saveMembers(updatedMembers);
    onRefresh();
    alert('Member removed from solidarity group.');
  };

  // Bulk Savings posting handler
  const handleBulkSavingsPost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroupId || !bulkAmount) return;

    const groupMembers = members.filter(m => m.groupId === selectedGroupId);
    if (groupMembers.length === 0) {
      alert('This group has no members to post contributions to.');
      return;
    }

    setIsBulkPosting(true);
    const depositPerMember = parseFloat(bulkAmount);
    const txs = StorageService.getTransactions();
    let currentTransactions = [...txs];
    let updatedMembersList = [...members];

    groupMembers.forEach(m => {
      const transaction = FinanceEngine.createTransaction(
        m.id,
        TransactionType.SAVINGS,
        depositPerMember,
        `${bulkDescription} - ${groups.find(g => g.id === selectedGroupId)?.name}`,
        m.totalSavings
      );
      currentTransactions.push(transaction);

      updatedMembersList = updatedMembersList.map(member => {
        if (member.id === m.id) {
          return { ...member, totalSavings: member.totalSavings + depositPerMember };
        }
        return member;
      });
    });

    StorageService.saveTransactions(currentTransactions);
    StorageService.saveMembers(updatedMembersList);
    setBulkAmount('');
    setIsBulkPosting(false);
    onRefresh();
    alert(`Bulk contribution of ${formatter.format(depositPerMember)} posted successfully to all ${groupMembers.length} group members.`);
  };

  // Compute calculated metrics for each group
  const groupMetrics = useMemo(() => {
    return groups.map(g => {
      const gMembers = members.filter(m => m.groupId === g.id);
      const totalSavings = gMembers.reduce((sum, m) => sum + m.totalSavings, 0);
      const totalOutstandingLoans = gMembers.reduce((sum, m) => sum + m.outstandingBalance, 0);
      return {
        id: g.id,
        memberCount: gMembers.length,
        totalSavings,
        totalOutstandingLoans,
        avgSavings: gMembers.length > 0 ? totalSavings / gMembers.length : 0
      };
    });
  }, [groups, members]);

  // Aggregate stats across all Saccora groups
  const aggregateStats = useMemo(() => {
    const totalGroups = groups.length;
    const assignedCount = members.filter(m => m.groupId).length;
    const totalOutstandingLoansInGroups = members.filter(m => m.groupId).reduce((sum, m) => sum + m.outstandingBalance, 0);
    const totalSavingsInGroups = members.filter(m => m.groupId).reduce((sum, m) => sum + m.totalSavings, 0);

    return { totalGroups, assignedCount, totalOutstandingLoansInGroups, totalSavingsInGroups };
  }, [groups, members]);

  // Filter groups
  const filteredGroups = useMemo(() => {
    return groups.filter(g => 
      g.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
      g.code.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [groups, searchTerm]);

  // Active Selected Group details
  const activeGroup = useMemo(() => {
    return groups.find(g => g.id === selectedGroupId) || null;
  }, [groups, selectedGroupId]);

  // Members currently assigned to selected group
  const activeGroupMembers = useMemo(() => {
    if (!selectedGroupId) return [];
    return members.filter(m => m.groupId === selectedGroupId);
  }, [members, selectedGroupId]);

  // Unassigned members available for assignment
  const unassignedMembers = useMemo(() => {
    return members.filter(m => !m.groupId);
  }, [members]);

  const activeGroupStats = useMemo(() => {
    if (!selectedGroupId) return null;
    return groupMetrics.find(m => m.id === selectedGroupId) || null;
  }, [groupMetrics, selectedGroupId]);

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      
      {/* Premium Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 p-8 rounded-3xl border border-slate-700/50 shadow-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative overflow-hidden text-white">
        <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>
        
        <div className="space-y-2">
          <div className="flex items-center space-x-2 text-indigo-400 font-bold uppercase tracking-widest text-xs">
            <UsersRound size={16} />
            <span>Cooperative Solidarity Circles</span>
          </div>
          <h1 className="text-3xl font-black tracking-tight">Group Management</h1>
          <p className="text-slate-300 max-w-xl text-sm leading-relaxed">
            Organize cooperative members into high-yield solidarity groups, manage collective targets, and post bulk savings allocations effortlessly.
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold px-6 py-3 rounded-2xl shadow-lg transition-transform hover:scale-[1.01] flex items-center space-x-2 text-xs uppercase tracking-wider shrink-0"
        >
          <FolderPlus size={16} />
          <span>Form Solidarity Group</span>
        </button>
      </div>

      {/* Aggregate Stats Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-lg flex flex-col justify-between h-full min-w-0">
          <div className="min-w-0">
            <span className="text-[11px] sm:text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest block mb-1.5 truncate">Active Circles</span>
            <AutoFitText 
              text={aggregateStats.totalGroups} 
              minFontSizeRem={0.8} 
              maxFontSizeRem={1.75} 
              className="text-slate-800 dark:text-slate-100 py-0.5" 
            />
          </div>
          <p className="text-[10px] sm:text-xs text-slate-400 dark:text-slate-500 mt-2.5 shrink-0">Solidarity circles registered</p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-lg flex flex-col justify-between h-full min-w-0">
          <div className="min-w-0">
            <span className="text-[11px] sm:text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest block mb-1.5 truncate">Group-Associated Members</span>
            <AutoFitText 
              text={aggregateStats.assignedCount} 
              minFontSizeRem={0.8} 
              maxFontSizeRem={1.75} 
              className="text-slate-800 dark:text-slate-100 py-0.5" 
            />
          </div>
          <p className="text-[10px] sm:text-xs text-indigo-500 font-semibold mt-2.5 shrink-0">
            {members.length > 0 ? ((aggregateStats.assignedCount / members.length) * 100).toFixed(0) : 0}% of all members
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-lg flex flex-col justify-between h-full min-w-0">
          <div className="min-w-0">
            <span className="text-[11px] sm:text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest block mb-1.5 truncate">Collective Group Savings</span>
            <AutoFitText 
              text={formatter.format(aggregateStats.totalSavingsInGroups)} 
              minFontSizeRem={0.8} 
              maxFontSizeRem={1.75} 
              className="text-slate-800 dark:text-slate-100 py-0.5" 
            />
          </div>
          <p className="text-[10px] sm:text-xs text-emerald-500 font-semibold mt-2.5 shrink-0">Pooled capital in active groups</p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-lg flex flex-col justify-between h-full min-w-0">
          <div className="min-w-0">
            <span className="text-[11px] sm:text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest block mb-1.5 truncate">Group Loans Outstanding</span>
            <AutoFitText 
              text={formatter.format(aggregateStats.totalOutstandingLoansInGroups)} 
              minFontSizeRem={0.8} 
              maxFontSizeRem={1.75} 
              className="text-slate-800 dark:text-slate-100 py-0.5" 
            />
          </div>
          <p className="text-[10px] sm:text-xs text-rose-500 font-semibold mt-2.5 shrink-0">Risk exposure within groups</p>
        </div>
      </div>

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Side: Groups Directory */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 rounded-3xl shadow-xl space-y-6">
            <div className="space-y-1">
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-lg">Solidarity Circles</h3>
              <p className="text-xs text-slate-400">Select a group to manage memberships and post bulk payments</p>
            </div>

            {/* Group search */}
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                placeholder="Search groups..."
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs font-semibold"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            {/* List of groups */}
            <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
              {filteredGroups.map(group => {
                const metrics = groupMetrics.find(m => m.id === group.id);
                const isSelected = selectedGroupId === group.id;

                return (
                  <div
                    key={group.id}
                    onClick={() => setSelectedGroupId(group.id)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between relative group ${
                      isSelected 
                        ? 'bg-gradient-to-br from-indigo-50 to-indigo-100/50 dark:from-indigo-950/20 dark:to-slate-900 border-indigo-200 dark:border-indigo-900 shadow-md ring-2 ring-indigo-500/20' 
                        : 'bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-850 border-slate-100 dark:border-slate-850'
                    }`}
                  >
                    <div>
                      <div className="flex justify-between items-start mb-2">
                        <span className="font-mono text-[9px] font-bold text-indigo-500 bg-indigo-500/10 px-2 py-0.5 rounded">
                          {group.code}
                        </span>
                        <button
                          onClick={(e) => handleDeleteGroup(group.id, e)}
                          className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-rose-50 hover:text-rose-500 rounded-lg text-slate-400 transition-all"
                          title="Dissolve Group"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>

                      <h4 className="font-extrabold text-slate-800 dark:text-white text-sm leading-tight">
                        {group.name}
                      </h4>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 line-clamp-1">
                        {group.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-4 mt-3 border-t border-slate-100 dark:border-slate-850/60 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                      <span>{metrics?.memberCount || 0} Members</span>
                      <span className="font-mono text-emerald-600 dark:text-emerald-400">
                        {formatter.format(metrics?.totalSavings || 0)}
                      </span>
                    </div>
                  </div>
                );
              })}

              {filteredGroups.length === 0 && (
                <div className="text-center py-12 text-slate-400 dark:text-slate-500 italic text-xs">
                  No solidarity groups found. Create one to begin.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Side: Group details & bulk actions */}
        <div className="lg:col-span-2 space-y-6">
          {activeGroup && activeGroupStats ? (
            <div className="space-y-6 animate-in fade-in duration-300">
              
              {/* Active Group Info Panel */}
              <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 rounded-3xl shadow-xl space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center space-x-3">
                    <div className="bg-indigo-500/10 border border-indigo-500/20 p-2.5 rounded-2xl text-indigo-500">
                      <Users size={22} />
                    </div>
                    <div>
                      <h3 className="font-black text-slate-800 dark:text-slate-100 text-xl">{activeGroup.name}</h3>
                      <p className="text-[10px] font-mono text-indigo-500 font-black tracking-widest uppercase">{activeGroup.code} • Solidarity Circle</p>
                    </div>
                  </div>

                  <div className="flex gap-2 text-xs">
                    <span className="px-3 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200/50 dark:border-slate-700/80 rounded-full font-bold text-slate-500 dark:text-slate-300">
                      Cycle: {activeGroup.meetingCycle} ({activeGroup.meetingDay})
                    </span>
                    <span className="px-3 py-1 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-full font-bold">
                      Target: {formatter.format(activeGroup.contributionTarget)}
                    </span>
                  </div>
                </div>

                <p className="text-slate-600 dark:text-slate-300 text-xs leading-relaxed">
                  {activeGroup.description}
                </p>

                {/* Sub-metrics */}
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-slate-50/50 dark:bg-slate-800/20 p-4 rounded-2xl border border-slate-100 dark:border-slate-850">
                    <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block mb-1">Group Capitalization</span>
                    <span className="text-base font-black text-slate-800 dark:text-white font-mono">{formatter.format(activeGroupStats.totalSavings)}</span>
                  </div>
                  <div className="bg-slate-50/50 dark:bg-slate-800/20 p-4 rounded-2xl border border-slate-100 dark:border-slate-850">
                    <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block mb-1">Active Borrowing</span>
                    <span className="text-base font-black text-rose-500 font-mono">{formatter.format(activeGroupStats.totalOutstandingLoans)}</span>
                  </div>
                  <div className="bg-slate-50/50 dark:bg-slate-800/20 p-4 rounded-2xl border border-slate-100 dark:border-slate-850">
                    <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block mb-1">Average Contributed</span>
                    <span className="text-base font-black text-indigo-500 font-mono">{formatter.format(activeGroupStats.avgSavings)}</span>
                  </div>
                </div>
              </div>

              {/* Group bulk posting & assignment split */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Bulk Savings Post Form */}
                <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 rounded-3xl shadow-xl space-y-4">
                  <div className="flex items-center space-x-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="bg-emerald-500/10 p-2 rounded-xl text-emerald-500">
                      <Coins size={18} />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 dark:text-slate-100 text-sm">Post Group Contributions</h4>
                      <p className="text-[9px] text-slate-400 uppercase tracking-widest font-semibold">Bulk deposit system</p>
                    </div>
                  </div>

                  <form onSubmit={handleBulkSavingsPost} className="space-y-4">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">Contribution per Member ($)</label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold">$</span>
                        <input
                          type="number"
                          required
                          step="0.01"
                          placeholder={activeGroup.contributionTarget.toString()}
                          className="w-full pl-7 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs font-bold"
                          value={bulkAmount}
                          onChange={(e) => setBulkAmount(e.target.value)}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">Narrative/Description</label>
                      <input
                        type="text"
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs font-semibold"
                        value={bulkDescription}
                        onChange={(e) => setBulkDescription(e.target.value)}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isBulkPosting || activeGroupMembers.length === 0}
                      className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold py-2.5 rounded-xl text-xs uppercase tracking-wider transition-colors disabled:opacity-50"
                    >
                      Post Solidarity Deposit
                    </button>
                  </form>
                </div>

                {/* Add Member assignment Form */}
                <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 rounded-3xl shadow-xl space-y-4">
                  <div className="flex items-center space-x-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="bg-indigo-500/10 p-2 rounded-xl text-indigo-500">
                      <UserPlus size={18} />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 dark:text-slate-100 text-sm">Assign Member</h4>
                      <p className="text-[9px] text-slate-400 uppercase tracking-widest font-semibold">Join solidarity circle</p>
                    </div>
                  </div>

                  <form onSubmit={handleAssignMember} className="space-y-4">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">Select Unassigned Member</label>
                      <select
                        required
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs font-semibold"
                        value={memberToAssign}
                        onChange={(e) => setMemberToAssign(e.target.value)}
                      >
                        <option value="">Choose a member...</option>
                        {unassignedMembers.map(m => (
                          <option key={m.id} value={m.id}>{m.name} ({m.memberId})</option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="submit"
                      disabled={unassignedMembers.length === 0}
                      className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold py-2.5 rounded-xl text-xs uppercase tracking-wider transition-colors disabled:opacity-50"
                    >
                      Add Member to Group
                    </button>
                  </form>
                </div>

              </div>

              {/* Members List Table */}
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 overflow-hidden shadow-xl">
                <div className="p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h4 className="font-bold text-slate-800 dark:text-slate-100 text-sm flex items-center">
                    <Users size={16} className="mr-2 text-indigo-500" />
                    Enrolled Circle Members ({activeGroupMembers.length})
                  </h4>

                  {activeGroupMembers.length > 0 && (
                    <button
                      onClick={() => PDFGeneratorService.exportAllMembersBusinessCardsPDF(activeGroupMembers)}
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow flex items-center space-x-1.5 shrink-0 self-start sm:self-auto"
                      title="Export printable business cards for all members in this group circle"
                    >
                      <CreditCard size={14} />
                      <span>Export Group ID Cards (PDF)</span>
                    </button>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50/50 dark:bg-slate-800/30 text-slate-400 dark:text-slate-500 text-[10px] font-bold uppercase tracking-widest">
                        <th className="px-6 py-3.5">Member Details</th>
                        <th className="px-6 py-3.5">Savings Contribution</th>
                        <th className="px-6 py-3.5">Outstanding Borrowing</th>
                        <th className="px-6 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium text-slate-700 dark:text-slate-200">
                      {activeGroupMembers.map(m => (
                        <tr key={m.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                          <td className="px-6 py-4">
                            <div>
                              <p className="font-extrabold text-slate-800 dark:text-white">{m.name}</p>
                              <p className="text-[10px] font-mono text-slate-400 mt-0.5">{m.memberId}</p>
                            </div>
                          </td>
                          <td className="px-6 py-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            {formatter.format(m.totalSavings)}
                          </td>
                          <td className="px-6 py-4 font-mono font-bold text-rose-500">
                            {formatter.format(m.outstandingBalance)}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex justify-end items-center space-x-2">
                              <button
                                onClick={() => PDFGeneratorService.exportSingleMemberBusinessCardPDF(m)}
                                className="p-1.5 bg-slate-50 hover:bg-indigo-50 hover:text-indigo-600 dark:bg-slate-800 dark:hover:bg-indigo-950/40 text-slate-400 rounded-lg transition-colors border border-slate-200/50 dark:border-slate-750"
                                title="Export Member Business Card (PDF)"
                              >
                                <CreditCard size={14} />
                              </button>
                              <button
                                onClick={() => handleUnassignMember(m.id)}
                                className="px-2.5 py-1 bg-slate-50 hover:bg-rose-50 hover:text-rose-500 dark:bg-slate-800 dark:hover:bg-rose-950/30 text-slate-500 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors border border-slate-200/50 dark:border-slate-750"
                              >
                                Unassign
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}

                      {activeGroupMembers.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-6 py-10 text-center text-slate-400 italic">
                            No members assigned to this group circle. Assign members to begin.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          ) : (
            <div className="bg-slate-50 dark:bg-slate-900/40 border border-dashed border-slate-200 dark:border-slate-800 p-16 rounded-3xl text-center text-slate-400 dark:text-slate-500 flex flex-col items-center justify-center space-y-3 h-full min-h-[400px]">
              <UsersRound size={44} className="opacity-15 text-indigo-500" />
              <div>
                <h4 className="font-bold text-slate-700 dark:text-slate-300">No Circle Selected</h4>
                <p className="text-xs max-w-sm mt-1 leading-relaxed">
                  Select a Solidarity Group from the side menu to view collective performance metrics, assign members, and post automated group-wide deposits.
                </p>
              </div>
            </div>
          )}
        </div>

      </div>

      {/* CREATE GROUP MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
            
            <div className="px-6 py-5 bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <div>
                <h2 className="text-base font-black tracking-tight flex items-center gap-2">
                  <FolderPlus size={18} className="text-indigo-400" />
                  Form Solidarity Circle
                </h2>
                <p className="text-[9px] text-indigo-400 font-bold uppercase tracking-widest">Cooperative Group Provisioning</p>
              </div>
              <button 
                onClick={() => setShowCreateModal(false)} 
                className="text-slate-400 hover:text-white bg-white/10 p-2 rounded-xl"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateGroup} className="p-6 space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Group Circle Name</label>
                <input 
                  type="text"
                  required
                  placeholder="e.g. Unity Farmers Solidarity"
                  className="w-full px-4 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-xs font-semibold"
                  value={groupForm.name}
                  onChange={e => setGroupForm({...groupForm, name: e.target.value})}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Unique Group Code</label>
                  <div className="flex space-x-1.5">
                    <input 
                      type="text"
                      required
                      placeholder="GP-SR-101"
                      className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-xs font-mono font-bold"
                      value={groupForm.code}
                      onChange={e => setGroupForm({...groupForm, code: e.target.value})}
                    />
                    <button
                      type="button"
                      onClick={generateGroupCode}
                      className="px-3 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                    >
                      Gen
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Weekly Target ($)</label>
                  <input 
                    type="number"
                    required
                    className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-xs font-bold font-mono"
                    value={groupForm.contributionTarget}
                    onChange={e => setGroupForm({...groupForm, contributionTarget: e.target.value})}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Meeting Cycle</label>
                  <select 
                    className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-xs font-semibold"
                    value={groupForm.meetingCycle}
                    onChange={e => setGroupForm({...groupForm, meetingCycle: e.target.value as any})}
                  >
                    <option value="WEEKLY">Weekly Meetings</option>
                    <option value="MONTHLY">Monthly Meetings</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Meeting Weekday</label>
                  <select 
                    className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-xs font-semibold"
                    value={groupForm.meetingDay}
                    onChange={e => setGroupForm({...groupForm, meetingDay: e.target.value})}
                  >
                    <option value="Monday">Monday</option>
                    <option value="Tuesday">Tuesday</option>
                    <option value="Wednesday">Wednesday</option>
                    <option value="Thursday">Thursday</option>
                    <option value="Friday">Friday</option>
                    <option value="Saturday">Saturday</option>
                    <option value="Sunday">Sunday</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">Group Circle Description</label>
                <textarea 
                  rows={2}
                  placeholder="Describe the purpose, membership profile, or locality of this solidarity group..."
                  className="w-full px-4 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-xs font-medium"
                  value={groupForm.description}
                  onChange={e => setGroupForm({...groupForm, description: e.target.value})}
                />
              </div>

              <button 
                type="submit" 
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold py-3 rounded-xl text-xs uppercase tracking-wider transition-colors shadow-lg"
              >
                Launch Solidarity Group
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default GroupManager;
