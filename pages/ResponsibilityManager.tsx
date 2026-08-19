import React, { useState, useMemo } from 'react';
import { 
  Shield, 
  ShieldCheck, 
  UserCheck, 
  UserX, 
  Search, 
  Info, 
  ArrowRight, 
  KeyRound, 
  CheckCircle, 
  AlertCircle,
  Users,
  Briefcase,
  Sliders,
  Mail,
  Phone
} from 'lucide-react';
import { Member, MemberPosition, MemberStatus } from '../types';
import { StorageService } from '../services/storage';
import { useToast } from '../components/Toast';

interface ResponsibilityManagerProps {
  members: Member[];
  onRefresh: () => void;
}

const ResponsibilityManager: React.FC<ResponsibilityManagerProps> = ({ members, onRefresh }) => {
  const { showToast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [tempPosition, setTempPosition] = useState<MemberPosition>(MemberPosition.MEMBER);
  const [pinChangeMember, setPinChangeMember] = useState<Member | null>(null);
  const [customPin, setCustomPin] = useState('');

  // Sacco ID
  const activeSaccoId = StorageService.getSaccoId() || 'SSA-01';

  // Statistics & Committee members
  const executiveOfficers = useMemo(() => {
    return members.filter(m => m.position && m.position !== MemberPosition.MEMBER);
  }, [members]);

  const chairPerson = useMemo(() => members.find(m => m.position === MemberPosition.CHAIR), [members]);
  const treasurer = useMemo(() => members.find(m => m.position === MemberPosition.TREASURER), [members]);
  const secretary = useMemo(() => members.find(m => m.position === MemberPosition.SECRETARY), [members]);
  const auditor = useMemo(() => members.find(m => m.position === MemberPosition.AUDITOR), [members]);

  const filteredMembers = useMemo(() => {
    return members.filter(m => 
      m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.memberId.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [members, searchTerm]);

  // Handle Role Assignment
  const handleAssignRole = (memberId: string, position: MemberPosition) => {
    // Check if there's already someone holding this unique role, except MEMBER
    if (position !== MemberPosition.MEMBER) {
      const existing = members.find(m => m.position === position && m.id !== memberId);
      if (existing) {
        if (!confirm(`Warning: ${existing.name} is currently assigned as ${position}. Do you want to replace them and demote them to a standard Member?`)) {
          return;
        }
        // Demote existing holder
        const updated = members.map(m => {
          if (m.position === position) {
            return { ...m, position: MemberPosition.MEMBER };
          }
          return m;
        });
        StorageService.saveMembers(updated);
      }
    }

    const updatedMembers = StorageService.getMembers().map(m => {
      if (m.id === memberId) {
        return { ...m, position };
      }
      return m;
    });

    StorageService.saveMembers(updatedMembers);
    showToast(`Role updated successfully to ${position}.`, 'success');
    setSelectedMember(null);
    onRefresh();
  };

  // Reset or change Login PIN for a member
  const handleUpdatePIN = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinChangeMember || !customPin.trim()) return;

    if (customPin.trim().length < 4) {
      showToast('PIN code must be at least 4 characters long.', 'warning');
      return;
    }

    const updatedMembers = StorageService.getMembers().map(m => {
      if (m.id === pinChangeMember.id) {
        return { ...m, loginCode: customPin.trim() };
      }
      return m;
    });

    StorageService.saveMembers(updatedMembers);
    showToast(`Security PIN code updated for ${pinChangeMember.name}.`, 'success');
    setPinChangeMember(null);
    setCustomPin('');
    onRefresh();
  };

  const generateRandomPIN = () => {
    const randomPin = Math.floor(100000 + Math.random() * 900000).toString();
    setCustomPin(randomPin);
  };

  return (
    <div className="space-y-6">
      {/* Header and Brand context */}
      <div className="text-left space-y-1">
        <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
          <Shield className="text-indigo-600 dark:text-indigo-400" size={24} />
          Executive Committee & Roles
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Designate administrative responsibilities, grant specific access credentials, and audit executive permissions for {activeSaccoId}.
        </p>
      </div>

      {/* Committee Overview Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Chairperson Card */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm relative overflow-hidden text-left">
          <div className="absolute top-4 right-4 bg-indigo-500/10 p-2 rounded-xl text-indigo-500">
            <ShieldCheck size={18} />
          </div>
          <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest block mb-1">Chairperson</span>
          <h3 className="text-sm font-black text-slate-900 dark:text-white truncate">
            {chairPerson ? chairPerson.name : 'Not Designated'}
          </h3>
          <p className="text-[10px] text-slate-400 mt-1">
            {chairPerson ? `ID: ${chairPerson.memberId}` : 'Assign a committee chair below'}
          </p>
        </div>

        {/* Treasurer Card */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm relative overflow-hidden text-left">
          <div className="absolute top-4 right-4 bg-emerald-500/10 p-2 rounded-xl text-emerald-500">
            <Briefcase size={18} />
          </div>
          <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest block mb-1">Treasurer</span>
          <h3 className="text-sm font-black text-slate-900 dark:text-white truncate">
            {treasurer ? treasurer.name : 'Not Designated'}
          </h3>
          <p className="text-[10px] text-slate-400 mt-1">
            {treasurer ? `ID: ${treasurer.memberId}` : 'Assign a committee treasurer'}
          </p>
        </div>

        {/* Secretary Card */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm relative overflow-hidden text-left">
          <div className="absolute top-4 right-4 bg-amber-500/10 p-2 rounded-xl text-amber-500">
            <Sliders size={18} />
          </div>
          <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-widest block mb-1">Secretary</span>
          <h3 className="text-sm font-black text-slate-900 dark:text-white truncate">
            {secretary ? secretary.name : 'Not Designated'}
          </h3>
          <p className="text-[10px] text-slate-400 mt-1">
            {secretary ? `ID: ${secretary.memberId}` : 'Assign a committee secretary'}
          </p>
        </div>

        {/* Auditor Card */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm relative overflow-hidden text-left">
          <div className="absolute top-4 right-4 bg-rose-500/10 p-2 rounded-xl text-rose-500">
            <UserCheck size={18} />
          </div>
          <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-widest block mb-1">Auditor</span>
          <h3 className="text-sm font-black text-slate-900 dark:text-white truncate">
            {auditor ? auditor.name : 'Not Designated'}
          </h3>
          <p className="text-[10px] text-slate-400 mt-1">
            {auditor ? `ID: ${auditor.memberId}` : 'Assign a committee auditor'}
          </p>
        </div>
      </div>

      {/* Main Grid: Role Assignment and Permission Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Side: Member Role Registry Table */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800/80 shadow-xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800/80 pb-4">
            <div className="text-left">
              <h3 className="text-base font-black text-slate-900 dark:text-white">Active Executive Officers & Staff</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Select any member to modify their system clearance level or security credentials.</p>
            </div>
            
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
              <input 
                type="text" 
                placeholder="Search member by name/ID..." 
                className="pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-850 text-[10px] text-slate-400 uppercase tracking-wider font-extrabold">
                  <th className="pb-3 pl-2">Member</th>
                  <th className="pb-3">Clearance / Role</th>
                  <th className="pb-3">Security PIN</th>
                  <th className="pb-3 pr-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-slate-850">
                {filteredMembers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-400">
                      No members matching the search query found.
                    </td>
                  </tr>
                ) : (
                  filteredMembers.map(member => {
                    const isExecutive = member.position && member.position !== MemberPosition.MEMBER;
                    
                    return (
                      <tr key={member.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/20 transition-colors">
                        {/* Member identity */}
                        <td className="py-3.5 pl-2">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-slate-800 dark:text-slate-200">
                              {member.name.charAt(0)}
                            </div>
                            <div>
                              <p className="font-extrabold text-slate-900 dark:text-white">{member.name}</p>
                              <span className="text-[10px] text-slate-400 font-semibold">{member.memberId}</span>
                            </div>
                          </div>
                        </td>

                        {/* Clearance role badge */}
                        <td className="py-3.5">
                          {member.position === MemberPosition.CHAIR && (
                            <span className="text-[9px] bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 px-2 py-0.5 rounded-full font-black uppercase">
                              Chairperson / Admin
                            </span>
                          )}
                          {member.position === MemberPosition.TREASURER && (
                            <span className="text-[9px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full font-black uppercase">
                              Treasurer
                            </span>
                          )}
                          {member.position === MemberPosition.SECRETARY && (
                            <span className="text-[9px] bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded-full font-black uppercase">
                              Secretary
                            </span>
                          )}
                          {member.position === MemberPosition.AUDITOR && (
                            <span className="text-[9px] bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-500/20 px-2 py-0.5 rounded-full font-black uppercase">
                              Auditor
                            </span>
                          )}
                          {(!member.position || member.position === MemberPosition.MEMBER) && (
                            <span className="text-[9px] bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 px-2 py-0.5 rounded-full font-bold">
                              Standard Member
                            </span>
                          )}
                        </td>

                        {/* Security PIN code */}
                        <td className="py-3.5 font-mono text-xs text-slate-500 font-bold">
                          {member.loginCode ? (
                            <span className="flex items-center gap-1.5">
                              <KeyRound size={12} className="text-slate-400" />
                              {member.loginCode}
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">No credentials</span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 pr-2 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => {
                                setSelectedMember(member);
                                setTempPosition(member.position || MemberPosition.MEMBER);
                              }}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-[10px] font-black uppercase text-slate-700 dark:text-slate-300 rounded-xl transition-colors"
                            >
                              Edit Role
                            </button>
                            <button
                              onClick={() => {
                                setPinChangeMember(member);
                                setCustomPin(member.loginCode || '');
                              }}
                              className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/40 text-[10px] font-black uppercase text-indigo-600 dark:text-indigo-400 rounded-xl transition-colors"
                            >
                              Reset PIN
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Side: Role Description and matrix */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* Permission Matrix card */}
          <div className="bg-slate-950 text-slate-300 p-6 rounded-3xl border border-slate-800 shadow-xl space-y-4 text-left">
            <div className="flex items-center space-x-2">
              <Info size={16} className="text-indigo-400" />
              <h4 className="text-xs font-black uppercase tracking-wider text-white">System Responsibility Matrix</h4>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Designated roles grant localized administrative access on Saccora. Executive officers can log in securely using their individual Member IDs and PINs.
            </p>

            <div className="space-y-3.5 pt-2 text-[11px]">
              <div className="space-y-1">
                <span className="font-extrabold text-white block">Chairperson / Admin:</span>
                <span className="text-slate-400 block leading-tight">Full administrative clearance. Grants final loan approvals, creates solidarity groups, and oversees all system configurations.</span>
              </div>
              <div className="space-y-1 border-t border-slate-900 pt-3">
                <span className="font-extrabold text-emerald-400 block">Treasurer:</span>
                <span className="text-slate-400 block leading-tight">Financial ledgers and postings. Handles daily savings deposits, registers voluntary contributions, manages repayments, and calculates shareouts.</span>
              </div>
              <div className="space-y-1 border-t border-slate-900 pt-3">
                <span className="font-extrabold text-amber-400 block">Secretary:</span>
                <span className="text-slate-400 block leading-tight">Operations and dispatches. Registers and updates members, coordinates solidarity circles, and designs SMS broadcast dispatches.</span>
              </div>
              <div className="space-y-1 border-t border-slate-900 pt-3">
                <span className="font-extrabold text-rose-400 block">Auditor:</span>
                <span className="text-slate-400 block leading-tight">Transparent oversight. Read-only access to logs, transaction history, general ledger reports, and AI projections for independent auditing.</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL: Assign Role / Position */}
      {selectedMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md p-6 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 text-left space-y-6">
            <div className="flex justify-between items-start">
              <div>
                <span className="text-[9px] font-black text-indigo-500 uppercase tracking-widest block">ADMIN CLEARANCE</span>
                <h3 className="text-base font-black text-slate-900 dark:text-white uppercase">Assign System Responsibility</h3>
              </div>
              <button 
                onClick={() => setSelectedMember(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white font-extrabold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-850">
                <p className="text-xs font-black text-slate-900 dark:text-white">{selectedMember.name}</p>
                <span className="text-[10px] text-slate-400 font-semibold">{selectedMember.memberId} • {selectedMember.phone}</span>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Select Responsibility Level</label>
                <select 
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none"
                  value={tempPosition}
                  onChange={e => setTempPosition(e.target.value as MemberPosition)}
                >
                  <option value={MemberPosition.MEMBER}>Standard Member (No Administrative Permissions)</option>
                  <option value={MemberPosition.CHAIR}>Chairperson / Admin (Full Permissions)</option>
                  <option value={MemberPosition.TREASURER}>Treasurer (Financial Posting Permissions)</option>
                  <option value={MemberPosition.SECRETARY}>Secretary (Member Registry & Communications)</option>
                  <option value={MemberPosition.AUDITOR}>Auditor (Read-only Oversight & Ledger Audit)</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => setSelectedMember(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-black uppercase text-slate-700 dark:text-slate-300 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleAssignRole(selectedMember.id, tempPosition)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-xs font-black uppercase text-white rounded-xl transition-colors"
              >
                Update Clearance
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Reset security PIN code */}
      {pinChangeMember && (
        <form onSubmit={handleUpdatePIN} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md p-6 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 text-left space-y-6">
            <div className="flex justify-between items-start">
              <div>
                <span className="text-[9px] font-black text-indigo-500 uppercase tracking-widest block">CREDENTIAL CONTROL</span>
                <h3 className="text-base font-black text-slate-900 dark:text-white uppercase">Reset Member Security PIN</h3>
              </div>
              <button 
                type="button"
                onClick={() => setPinChangeMember(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white font-extrabold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-850 text-xs">
                <p className="font-black text-slate-900 dark:text-white">{pinChangeMember.name}</p>
                <span className="text-[10px] text-slate-400 font-semibold block">{pinChangeMember.memberId}</span>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Security Login PIN / Code</label>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    placeholder="Enter security code or generate..." 
                    className="flex-1 px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none"
                    value={customPin}
                    onChange={e => setCustomPin(e.target.value)}
                    required
                  />
                  <button 
                    type="button"
                    onClick={generateRandomPIN}
                    className="px-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-black uppercase text-indigo-600 dark:text-indigo-400 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors"
                  >
                    Auto Generate
                  </button>
                </div>
                <p className="text-[9px] text-slate-400 mt-1 italic leading-tight">This unique security code allows executive staff to log in securely to their respective Saccora consoles.</p>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPinChangeMember(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-black uppercase text-slate-700 dark:text-slate-300 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-xs font-black uppercase text-white rounded-xl transition-colors"
              >
                Save Credentials
              </button>
            </div>
          </div>
        </form>
      )}

    </div>
  );
};

export default ResponsibilityManager;
