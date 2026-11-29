import {
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { CustomerNotice, CustomerNoticeEventType, User } from '../../types';

interface Props {
  users: User[];
  preselectedUserUid?: string | null;
  onClearPreselectedUser?: () => void;
  fetchCustomerNotices: (opts?: { userUid?: string; unreadOnly?: boolean }) => Promise<CustomerNotice[]>;
  sendCustomerNotice: (data: {
    targetUserUids: string[];
    title: string;
    message: string;
    eventType?: CustomerNoticeEventType;
  }) => Promise<{ success: boolean; message?: string; count?: number; notices?: CustomerNotice[] }>;
  deleteCustomerNotice: (id: string) => Promise<{ success: boolean; message?: string }>;
  onNotify: (res: { success: boolean; message?: string }) => void;
}

const QUICK_TEMPLATES: {
  label: string;
  eventType: CustomerNoticeEventType;
  title: string;
  message: string;
}[] = [
  {
    label: 'Inactivity Reminder',
    eventType: 'inactivity_reminder',
    title: 'Account Activity Reminder',
    message:
      'We noticed you have not worked on your account for a long time. Please log in, complete your active order cycle, or contact Customer Service if you need assistance.',
  },
  {
    label: 'Platform Event',
    eventType: 'event',
    title: 'Special Member Event Notice',
    message:
      'A new platform event is now active on your account. Please review your dashboard and complete your orders to receive full benefits.',
  },
  {
    label: 'Account Notice',
    eventType: 'notice',
    title: 'Important Account Update',
    message:
      'Please check your account status and contact Customer Service if you have any questions regarding deposits, tasks, or withdrawals.',
  },
];

export const AdminCustomerEventsTab: React.FC<Props> = ({
  users,
  preselectedUserUid,
  onClearPreselectedUser,
  fetchCustomerNotices,
  sendCustomerNotice,
  deleteCustomerNotice,
  onNotify,
}) => {
  const [selectedUids, setSelectedUids] = useState<Set<string>>(new Set());
  const [customerSearch, setCustomerSearch] = useState('');
  const [eventType, setEventType] = useState<CustomerNoticeEventType>('inactivity_reminder');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);

  const [notices, setNotices] = useState<CustomerNotice[]>([]);
  const [loadingNotices, setLoadingNotices] = useState(false);
  const [eventSearch, setEventSearch] = useState('');
  const [eventStatusFilter, setEventStatusFilter] = useState<'all' | 'unread' | 'read'>('all');

  const loadNotices = async () => {
    setLoadingNotices(true);
    try {
      const list = await fetchCustomerNotices();
      setNotices(list);
    } finally {
      setLoadingNotices(false);
    }
  };

  useEffect(() => {
    loadNotices();
  }, []);

  useEffect(() => {
    if (preselectedUserUid) {
      setSelectedUids((prev) => new Set(prev).add(String(preselectedUserUid)));
      if (onClearPreselectedUser) onClearPreselectedUser();
    }
  }, [preselectedUserUid]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (!q) return true;
      return u.username.toLowerCase().includes(q) || String(u.uid).toLowerCase().includes(q);
    });
  }, [users, customerSearch]);

  const filteredNotices = useMemo(() => {
    const q = eventSearch.trim().toLowerCase();
    return notices.filter((n) => {
      if (eventStatusFilter === 'unread' && n.isRead) return false;
      if (eventStatusFilter === 'read' && !n.isRead) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.message.toLowerCase().includes(q) ||
        n.targetUsername.toLowerCase().includes(q) ||
        n.targetUserUid.toLowerCase().includes(q)
      );
    });
  }, [notices, eventSearch, eventStatusFilter]);

  const toggleUid = (uid: string) => {
    setSelectedUids((prev) => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedUids.size === 0) {
      onNotify({ success: false, message: 'Please select at least one individual customer.' });
      return;
    }
    if (!title.trim()) {
      onNotify({ success: false, message: 'Please enter a message/event title.' });
      return;
    }
    if (!message.trim()) {
      onNotify({ success: false, message: 'Please enter the pop-up message content.' });
      return;
    }
    setIsSending(true);
    try {
      const res = await sendCustomerNotice({
        targetUserUids: Array.from(selectedUids),
        title: title.trim(),
        message: message.trim(),
        eventType,
      });
      onNotify(res);
      if (res.success) {
        setTitle('');
        setMessage('');
        await loadNotices();
      }
    } finally {
      setIsSending(false);
    }
  };

  const handleDeleteNotice = async (id: string) => {
    const res = await deleteCustomerNotice(id);
    onNotify(res);
    if (res.success) {
      setNotices((prev) => prev.filter((n) => n.id !== id));
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* LEFT: Composer + Selected Individual Customer Picker */}
      <div className="xl:col-span-5 bg-[#0f1523] border border-[#1d273b] rounded-xl p-4 sm:p-5 space-y-4">
        <div>
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Send className="w-4 h-4 text-amber-400" />
            <span>Send Pop-up Message / Event to Customers</span>
          </h2>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Selected individual customers will see this message/event as a pop-up immediately when they open their account.
          </p>
        </div>

        {/* Quick Templates */}
        <div className="space-y-1.5">
          <span className="text-[11px] font-semibold text-slate-400 block">Quick Templates:</span>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => {
                  setEventType(tpl.eventType);
                  setTitle(tpl.title);
                  setMessage(tpl.message);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-amber-300 cursor-pointer transition-colors"
              >
                + {tpl.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSend} className="space-y-3 text-xs">
          <div>
            <label className="text-[11px] font-semibold text-slate-300 block mb-1">
              Message / Event Type
            </label>
            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value as CustomerNoticeEventType)}
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
            >
              <option value="inactivity_reminder">Inactivity Reminder (Not worked for a long time)</option>
              <option value="message">Direct Admin Message</option>
              <option value="event">Platform Event</option>
              <option value="notice">Official Notice</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-300 block mb-1">
              Pop-up Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={160}
              placeholder="e.g. Account Activity Reminder"
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-300 block mb-1">
              Pop-up Message Content
            </label>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={2000}
              placeholder="Write the message or event announcement shown in the customer's pop-up..."
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
            />
          </div>

          {/* Individual Customer Selector */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-200 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-cyan-400" />
                <span>Select Individual Customers ({selectedUids.size} selected)</span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedUids((prev) => {
                      const next = new Set(prev);
                      filteredCustomers.forEach((u) => next.add(String(u.uid)));
                      return next;
                    });
                  }}
                  className="text-[10px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold cursor-pointer"
                >
                  Select Filtered
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedUids(new Set())}
                  className="text-[10px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-rose-300 font-semibold cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Search customer username or UID..."
                className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-[11px] text-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
              />
            </div>

            <div className="max-h-56 overflow-y-auto space-y-1 pr-1">
              {filteredCustomers.map((u) => {
                const uid = String(u.uid);
                const checked = selectedUids.has(uid);
                return (
                  <label
                    key={u.id}
                    className={`flex items-center justify-between gap-2 p-2 rounded-lg border cursor-pointer transition-colors ${
                      checked
                        ? 'bg-amber-500/10 border-amber-500/40 text-white'
                        : 'bg-slate-900/60 border-slate-800/80 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleUid(uid)}
                        className="rounded border-slate-600 text-amber-500 focus:ring-amber-500 cursor-pointer"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-[11px] truncate">{u.username}</span>
                          {u.isAgentAccount && (
                            <span className="px-1 rounded bg-violet-500/20 text-violet-300 text-[9px] font-bold">
                              Agent
                            </span>
                          )}
                          {u.isDemoAccount && (
                            <span className="px-1 rounded bg-cyan-500/20 text-cyan-300 text-[9px] font-bold">
                              Demo
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] font-mono text-slate-400 block">
                          UID: {uid} · Tasks: {u.currentCycleTasks || 0}/25 · Last Active: {u.lastActiveDate || u.createdAt?.substring(0, 10) || 'N/A'}
                        </span>
                      </div>
                    </div>
                    <span className="font-mono text-[10px] text-emerald-400 font-bold shrink-0">
                      ${u.balance.toFixed(2)}
                    </span>
                  </label>
                );
              })}
              {filteredCustomers.length === 0 && (
                <p className="text-[11px] text-slate-500 text-center py-4">
                  No matching customers found.
                </p>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={isSending || selectedUids.size === 0}
            className="w-full py-2.5 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-slate-950 font-black rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
          >
            <Send className="w-3.5 h-3.5" />
            <span>
              {isSending
                ? 'Sending Pop-up Notice...'
                : `Send Pop-up to ${selectedUids.size} Selected Customer${selectedUids.size === 1 ? '' : 's'}`}
            </span>
          </button>
        </form>
      </div>

      {/* RIGHT: View Events & Sent Messages Log */}
      <div className="xl:col-span-7 bg-[#0f1523] border border-[#1d273b] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-cyan-400" />
              <span>Sent Events &amp; Customer Messages ({filteredNotices.length})</span>
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              View all dispatched events and messages, delivery status, and customer pop-up acknowledgements
            </p>
          </div>
          <button
            type="button"
            onClick={loadNotices}
            disabled={loadingNotices}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingNotices ? 'animate-spin' : ''}`} />
            <span>Refresh Events</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex bg-[#141c2d] border border-[#1d273b] rounded-lg p-0.5 text-[11px]">
            {(['all', 'unread', 'read'] as const).map((statusKey) => (
              <button
                key={statusKey}
                type="button"
                onClick={() => setEventStatusFilter(statusKey)}
                className={`px-2.5 py-1 rounded-md font-semibold capitalize cursor-pointer ${
                  eventStatusFilter === statusKey
                    ? 'bg-[#1e2940] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {statusKey === 'unread'
                  ? 'Pending Pop-up'
                  : statusKey === 'read'
                  ? 'Opened by Customer'
                  : 'All Events'}
              </button>
            ))}
          </div>

          <div className="relative w-60">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="text"
              value={eventSearch}
              onChange={(e) => setEventSearch(e.target.value)}
              placeholder="Search title, message, or UID..."
              className="w-full bg-slate-900 border border-[#222f46] rounded-lg pl-8 pr-3 py-1.5 text-xs text-white focus:outline-hidden focus:ring-1 focus:ring-cyan-500"
            />
          </div>
        </div>

        <div className="space-y-2.5 max-h-[620px] overflow-y-auto pr-1">
          {filteredNotices.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-800 rounded-xl bg-slate-900/30 space-y-2">
              <Bell className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-xs font-semibold text-slate-400">
                No sent events or messages match your filter.
              </p>
            </div>
          ) : (
            filteredNotices.map((notice) => {
              const badgeColor =
                notice.eventType === 'inactivity_reminder'
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : notice.eventType === 'event'
                  ? 'bg-violet-500/20 text-violet-300 border-violet-500/40'
                  : notice.eventType === 'notice'
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                  : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
              return (
                <div
                  key={notice.id}
                  className="bg-slate-900/80 border border-slate-800 rounded-xl p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold uppercase ${badgeColor}`}>
                          {notice.eventType.replace('_', ' ')}
                        </span>
                        <h3 className="text-xs font-bold text-white">{notice.title}</h3>
                      </div>
                      <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-2">
                        <span>
                          To:{' '}
                          <strong className="text-slate-200">{notice.targetUsername || notice.targetUserUid}</strong>{' '}
                          <span className="font-mono text-amber-400">(UID: {notice.targetUserUid})</span>
                        </span>
                        <span>·</span>
                        <span>Sent: {notice.createdAt}</span>
                        <span>·</span>
                        <span>By: @{notice.senderAdmin}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {notice.isRead ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Opened {notice.readAt ? notice.readAt.substring(0, 16) : ''}</span>
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-bold inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>Pending Pop-up</span>
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteNotice(notice.id)}
                        title="Delete Event"
                        className="p-1 text-slate-400 hover:text-rose-400 rounded hover:bg-slate-800 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 bg-slate-950/70 border border-slate-800/80 rounded-lg p-2.5 whitespace-pre-line">
                    {notice.message}
                  </p>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
