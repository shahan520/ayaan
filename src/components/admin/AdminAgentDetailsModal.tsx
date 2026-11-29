import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  DollarSign,
  Loader2,
  RefreshCw,
  Search,
  UserCheck,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AgentReferralDetails,
  AgentReferredCustomerDetail,
  DepositRecord,
  User,
} from '../../types';

interface Props {
  agent: User;
  users: User[];
  deposits: DepositRecord[];
  fetchAgentDetails: (
    agentUid: string
  ) => Promise<{ success: boolean; details?: AgentReferralDetails; message?: string }>;
  onClose: () => void;
  onNotify: (res: { success: boolean; message?: string }) => void;
}

export const AdminAgentDetailsModal: React.FC<Props> = ({
  agent,
  users,
  deposits,
  fetchAgentDetails,
  onClose,
  onNotify,
}) => {
  const [details, setDetails] = useState<AgentReferralDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCustomerUids, setExpandedCustomerUids] = useState<Set<string>>(new Set());

  const loadDetails = async () => {
    setLoading(true);
    try {
      const res = await fetchAgentDetails(agent.uid);
      if (res.success && res.details) {
        setDetails(res.details);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetails();
  }, [agent.uid]);

  // Fallback computation from client state while API responds
  const fallbackDetails = useMemo<AgentReferralDetails>(() => {
    const matchKeys = new Set(
      [agent.inviteCode, agent.uid, agent.username]
        .filter(Boolean)
        .map((v) => String(v).trim().toUpperCase())
    );
    const referred = users.filter((u) => {
      if (String(u.uid) === String(agent.uid)) return false;
      const ref = String(u.referredBy || '').trim().toUpperCase();
      return Boolean(ref && matchKeys.has(ref));
    });

    const customers: AgentReferredCustomerDetail[] = referred
      .map((cust) => {
        const custUid = String(cust.uid);
        const custId = String(cust.id || '');
        const custNameLower = String(cust.username || '').trim().toLowerCase();
        const custDeps = deposits.filter((d) => {
          const dUid = String(d.userUid || '');
          const dId = String(d.userId || '');
          const dName = String(d.username || '').trim().toLowerCase();
          return (
            (dUid && dUid === custUid) ||
            (dId && (dId === custId || dId === custUid)) ||
            (custNameLower && dName === custNameLower)
          );
        });
        const approved = custDeps.filter((d) => d.status === 'approved');
        const pending = custDeps.filter((d) => d.status === 'pending');
        const approvedDepositTotal = Number(
          approved.reduce((sum, d) => sum + Number(d.amount || 0), 0).toFixed(4)
        );
        const pendingDepositTotal = Number(
          pending.reduce((sum, d) => sum + Number(d.amount || 0), 0).toFixed(4)
        );
        const totalDeposit = Number(
          Math.max(Number(cust.totalDeposit || 0), approvedDepositTotal).toFixed(4)
        );
        return {
          id: cust.id,
          uid: custUid,
          username: cust.username,
          status: cust.status,
          balance: Number(cust.balance || 0),
          frozenBalance: Number(cust.frozenBalance || 0),
          totalDeposit,
          approvedDepositTotal,
          approvedDepositCount: approved.length,
          pendingDepositTotal,
          pendingDepositCount: pending.length,
          totalWithdrawal: Number(cust.totalWithdrawal || 0),
          vipLevel: Number(cust.vipLevel || 0),
          isVipAccount: Boolean(cust.isVipAccount),
          workPermission: cust.workPermission === true,
          currentCycleTasks: Number(cust.currentCycleTasks || 0),
          cycleNumber: Number(cust.cycleNumber || 1),
          walletAddress: cust.wallet?.walletAddress || null,
          createdAt: cust.createdAt || '',
          deposits: custDeps,
        };
      })
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

    return {
      agent,
      summary: {
        totalReferredAccounts: customers.length,
        activeAccounts: customers.filter((c) => c.status === 'active').length,
        frozenAccounts: customers.filter((c) => c.status !== 'active').length,
        totalDepositedAcrossAll: Number(
          customers.reduce((sum, c) => sum + c.totalDeposit, 0).toFixed(4)
        ),
        totalApprovedDeposits: Number(
          customers.reduce((sum, c) => sum + c.approvedDepositTotal, 0).toFixed(4)
        ),
        totalCurrentBalance: Number(
          customers.reduce((sum, c) => sum + c.balance, 0).toFixed(4)
        ),
        totalWithdrawals: Number(
          customers.reduce((sum, c) => sum + c.totalWithdrawal, 0).toFixed(4)
        ),
      },
      customers,
    };
  }, [agent, users, deposits]);

  const activeData = details || fallbackDetails;
  const { summary, customers } = activeData;
  const inviteCode = activeData.agent?.inviteCode || agent.inviteCode || agent.uid;

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.username.toLowerCase().includes(q) ||
        c.uid.toLowerCase().includes(q) ||
        (c.walletAddress && c.walletAddress.toLowerCase().includes(q))
    );
  }, [customers, searchQuery]);

  const toggleExpand = (uid: string) => {
    setExpandedCustomerUids((prev) => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl bg-slate-950 border border-violet-500/40 rounded-2xl shadow-2xl overflow-hidden my-4 flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 bg-slate-900/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-violet-500/20 border border-violet-500/40 text-violet-300 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-white">{agent.username}</h3>
                <span className="px-2 py-0.5 rounded bg-violet-500/20 text-violet-300 border border-violet-500/40 text-[10px] font-black uppercase tracking-wider">
                  Agent Account
                </span>
                <span className="text-xs font-mono text-amber-400 font-bold">
                  UID: {agent.uid}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1 text-xs text-slate-400 flex-wrap">
                <span>Invite Code:</span>
                <span className="font-mono font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded">
                  {inviteCode}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(inviteCode);
                    onNotify({ success: true, message: `Copied invite code ${inviteCode}` });
                  }}
                  className="text-[11px] text-slate-300 hover:text-white inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy Code</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadDetails}
              disabled={loading}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Summary Metrics Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-4 bg-[#0b101b] border-b border-slate-800/90">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3">
            <span className="text-[11px] text-slate-400 block">Accounts Created with Code</span>
            <div className="text-xl font-black text-white mt-0.5 tabular-nums">
              {summary.totalReferredAccounts}
            </div>
            <span className="text-[10px] text-slate-400">
              <span className="text-emerald-400 font-semibold">{summary.activeAccounts} active</span>
              {' · '}
              <span className="text-rose-400 font-semibold">{summary.frozenAccounts} frozen</span>
            </span>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3">
            <span className="text-[11px] text-slate-400 block">Total Customer Deposits</span>
            <div className="text-xl font-black text-emerald-400 mt-0.5 font-mono tabular-nums">
              ${summary.totalDepositedAcrossAll.toFixed(2)}
            </div>
            <span className="text-[10px] text-slate-400">
              Approved vouchers: ${summary.totalApprovedDeposits.toFixed(2)}
            </span>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3">
            <span className="text-[11px] text-slate-400 block">Customer Current Balances</span>
            <div className="text-xl font-black text-amber-300 mt-0.5 font-mono tabular-nums">
              ${summary.totalCurrentBalance.toFixed(2)}
            </div>
            <span className="text-[10px] text-slate-400">Combined USDT balance</span>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3">
            <span className="text-[11px] text-slate-400 block">Customer Withdrawals</span>
            <div className="text-xl font-black text-cyan-300 mt-0.5 font-mono tabular-nums">
              ${summary.totalWithdrawals.toFixed(2)}
            </div>
            <span className="text-[10px] text-slate-400">Total withdrawn USDT</span>
          </div>
        </div>

        {/* Search Toolbar */}
        <div className="px-4 py-3 bg-slate-950 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold text-slate-200">
            Referred Customer Accounts ({filteredCustomers.length})
          </div>
          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter customer UID or username..."
              className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white focus:outline-hidden focus:ring-1 focus:ring-violet-500"
            />
          </div>
        </div>

        {/* Customer Table & Deposit History */}
        <div className="flex-1 overflow-y-auto p-4">
          {filteredCustomers.length === 0 ? (
            <div className="py-12 text-center space-y-2 border border-dashed border-slate-800 rounded-xl bg-slate-900/30">
              <Users className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-sm font-semibold text-slate-300">
                No accounts have been created with invite code {inviteCode} yet.
              </p>
              <p className="text-xs text-slate-500">
                Any user who registers using invite code <span className="font-mono text-emerald-400">{inviteCode}</span> will appear here with full deposit and account details.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredCustomers.map((cust) => {
                const isExpanded = expandedCustomerUids.has(cust.uid);
                return (
                  <div
                    key={cust.uid}
                    className="bg-slate-900/70 border border-slate-800 rounded-xl overflow-hidden"
                  >
                    <div className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                      {/* Identity */}
                      <div className="min-w-[180px] space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-white text-sm">{cust.username}</span>
                          <span className="font-mono text-[11px] text-amber-400 font-bold">
                            UID: {cust.uid}
                          </span>
                          {cust.status === 'active' ? (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-bold">
                              ACTIVE
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 text-[10px] font-bold">
                              FROZEN
                            </span>
                          )}
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px] font-bold">
                            VIP {cust.vipLevel}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-2">
                          <span>Joined: {cust.createdAt || 'N/A'}</span>
                          <span>·</span>
                          <span>
                            Tasks: <strong className="text-white">{cust.currentCycleTasks}/25</strong> (C#{cust.cycleNumber})
                          </span>
                          <span>·</span>
                          <span className={cust.workPermission ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                            {cust.workPermission ? 'Work Approved' : 'Work Pending'}
                          </span>
                        </div>
                        {cust.walletAddress && (
                          <div className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
                            <Wallet className="w-3 h-3 text-emerald-400 shrink-0" />
                            <span className="break-all">{cust.walletAddress}</span>
                          </div>
                        )}
                      </div>

                      {/* Financial Numbers */}
                      <div className="flex flex-wrap items-center gap-4 text-xs">
                        <div>
                          <span className="text-[10px] text-slate-400 block">Total Deposited</span>
                          <span className="font-mono font-black text-emerald-400 text-sm">
                            ${cust.totalDeposit.toFixed(2)}
                          </span>
                          {cust.pendingDepositTotal > 0 && (
                            <span className="text-[10px] text-amber-300 block">
                              Pending: ${cust.pendingDepositTotal.toFixed(2)}
                            </span>
                          )}
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block">Current Balance</span>
                          <span className="font-mono font-bold text-white text-sm">
                            ${cust.balance.toFixed(2)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block">Withdrawn</span>
                          <span className="font-mono font-semibold text-cyan-300 text-sm">
                            ${cust.totalWithdrawal.toFixed(2)}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleExpand(cust.uid)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Deposits ({cust.deposits.length})</span>
                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    {/* Expanded Deposit Breakdown */}
                    {isExpanded && (
                      <div className="border-t border-slate-800 bg-slate-950/70 p-3">
                        {cust.deposits.length === 0 ? (
                          <p className="text-[11px] text-slate-500 italic">
                            No individual deposit voucher records found (total deposit balance recorded: ${cust.totalDeposit.toFixed(2)}).
                          </p>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-[11px] text-slate-300">
                              <thead className="text-slate-400 uppercase text-[10px] border-b border-slate-800">
                                <tr>
                                  <th className="py-1.5 pr-3">Deposit ID</th>
                                  <th className="py-1.5 pr-3">Amount</th>
                                  <th className="py-1.5 pr-3">TXID / Hash</th>
                                  <th className="py-1.5 pr-3">Address</th>
                                  <th className="py-1.5 pr-3">Status</th>
                                  <th className="py-1.5">Date</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-800/70 font-mono">
                                {cust.deposits.map((dep) => (
                                  <tr key={dep.id}>
                                    <td className="py-1.5 pr-3 text-slate-400">{dep.id}</td>
                                    <td className="py-1.5 pr-3 font-bold text-emerald-400">
                                      ${Number(dep.amount || 0).toFixed(2)}
                                    </td>
                                    <td className="py-1.5 pr-3 max-w-[180px] truncate" title={dep.txid}>
                                      {dep.txid}
                                    </td>
                                    <td className="py-1.5 pr-3 max-w-[160px] truncate" title={dep.depositAddress}>
                                      {dep.depositAddress || 'N/A'}
                                    </td>
                                    <td className="py-1.5 pr-3 font-sans">
                                      {dep.status === 'approved' ? (
                                        <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
                                          <CheckCircle2 className="w-3 h-3" /> Approved
                                        </span>
                                      ) : dep.status === 'rejected' ? (
                                        <span className="inline-flex items-center gap-1 text-rose-400 font-bold">
                                          <XCircle className="w-3 h-3" /> Rejected
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
                                          <UserCheck className="w-3 h-3" /> Pending
                                        </span>
                                      )}
                                    </td>
                                    <td className="py-1.5 text-slate-400 whitespace-nowrap">
                                      {dep.createdAt}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
