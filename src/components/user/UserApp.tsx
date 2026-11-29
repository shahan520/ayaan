import { Bell, Calendar, CheckCircle2, Clock, Headphones, Home, ShoppingBag, User as UserIcon, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { CustomerNotice, DepositNavigationParams } from '../../types';
import {
  connectMonitorWebSocket,
  trackUserSessionStart,
} from '../../utils/monitoringClient';
import { AuthModal } from './auth/AuthModal';
import { DepositPage } from './subpages/DepositPage';
import { InvitePage } from './subpages/InvitePage';
import { RecordsPage } from './subpages/RecordsPage';
import { TeamsPage } from './subpages/TeamsPage';
import { WalletManagementPage } from './subpages/WalletManagementPage';
import { WithdrawalPage } from './subpages/WithdrawalPage';
import { HomeTab } from './tabs/HomeTab';
import { MenuTab } from './tabs/MenuTab';
import { MineTab } from './tabs/MineTab';
import { RecordTab } from './tabs/RecordTab';
import { ServiceTab } from './tabs/ServiceTab';

export const UserApp: React.FC = () => {
  const { currentUser, t, fetchCustomerNotices, acknowledgeCustomerNotices } = useApp();
  const [currentTab, setCurrentTab] = useState<'home' | 'service' | 'menu' | 'record' | 'mine'>('home');
  const [activeSubpage, setActiveSubpage] = useState<string | null>(null);
  const [depositNavParams, setDepositNavParams] = useState<DepositNavigationParams | null>(null);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [menuVisitKey, setMenuVisitKey] = useState<number>(0);
  const [unreadNotices, setUnreadNotices] = useState<CustomerNotice[]>([]);
  const dismissedNoticeIdsRef = useRef<Set<string>>(new Set());

  // Fetch unread Admin Messages / Events immediately on login, page load, focus, and polling
  useEffect(() => {
    dismissedNoticeIdsRef.current = new Set();
    if (!currentUser?.uid && !currentUser?.id) {
      setUnreadNotices([]);
      return;
    }
    let mounted = true;
    const loadUnreadNotices = async () => {
      const list = await fetchCustomerNotices({
        userUid: currentUser?.uid,
        userId: currentUser?.id,
        unreadOnly: true,
      });
      if (mounted) {
        setUnreadNotices(list.filter((n) => !dismissedNoticeIdsRef.current.has(n.id)));
      }
    };
    loadUnreadNotices();

    const handleVisibilityOrFocus = () => {
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
        loadUnreadNotices();
      }
    };
    const handleNoticeEvent = () => loadUnreadNotices();

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('tradeweb_customer_notices_updated', handleNoticeEvent);
    const timer = setInterval(loadUnreadNotices, 3000);

    return () => {
      mounted = false;
      clearInterval(timer);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('tradeweb_customer_notices_updated', handleNoticeEvent);
    };
  }, [currentUser?.uid, currentUser?.id, fetchCustomerNotices]);

  const handleAcknowledgeNotice = async (notice: CustomerNotice) => {
    dismissedNoticeIdsRef.current.add(notice.id);
    setUnreadNotices((prev) => prev.filter((n) => n.id !== notice.id));
    if (currentUser?.uid || currentUser?.id) {
      await acknowledgeCustomerNotices(currentUser.uid || '', [notice.id], currentUser.id);
    }
  };

  const handleAcknowledgeAllNotices = async () => {
    const ids = unreadNotices.map((n) => n.id);
    ids.forEach((id) => dismissedNoticeIdsRef.current.add(id));
    setUnreadNotices([]);
    if ((currentUser?.uid || currentUser?.id) && ids.length > 0) {
      await acknowledgeCustomerNotices(currentUser.uid || '', ids, currentUser.id);
    }
  };

  // Silent real-time presence & session/location capture (zero impact on UI or core workflows)
  useEffect(() => {
    if (!currentUser?.uid) return;
    trackUserSessionStart(currentUser.uid, currentUser.username);
    const disconnect = connectMonitorWebSocket({
      role: 'user',
      userUid: currentUser.uid,
      username: currentUser.username,
    });
    return () => disconnect();
  }, [currentUser?.uid, currentUser?.username]);

  const handleOpenMenu = () => {
    setActiveSubpage(null);
    setCurrentTab('menu');
    setMenuVisitKey((k) => k + 1);
  };

  // Navigation parameter handler for deposit page
  const handleNavigateToDeposit = (params?: DepositNavigationParams) => {
    setDepositNavParams(params || null);
    setActiveSubpage('deposit');
  };

  // FRESH VISIT / UNAUTHENTICATED REDIRECT GUARD:
  // If no user is authenticated, immediately display the Login/Registration portal.
  // When arriving via an invitation share link containing ?code=..., automatically activate Register mode.
  const isRegisterRequested =
    typeof window !== 'undefined' &&
    Boolean(
      new URLSearchParams(window.location.search).get('code') ||
      new URLSearchParams(window.location.search).get('inviteCode') ||
      new URLSearchParams(window.location.search).get('ref') ||
      window.location.hash.includes('code=') ||
      window.location.hash.includes('register') ||
      window.location.pathname.includes('register')
    );

  if (!currentUser) {
    return (
      <div className="relative flex-1 min-h-screen w-full bg-gradient-to-b from-[#4a121e] via-[#380b16] to-[#25050e] select-none font-sans">
        <AuthModal
          isOpen={true}
          onClose={() => {}}
          defaultMode={isRegisterRequested ? 'register' : 'login'}
        />
      </div>
    );
  }

  // Router for full-screen subpages (rendered on top while preserving mounted tab state)
  const renderSubpage = () => {
    if (activeSubpage === 'deposit') {
      return (
        <DepositPage
          onBack={() => {
            setDepositNavParams(null);
            setActiveSubpage(null);
          }}
          onNavigateToRecords={() => setActiveSubpage('deposit-records')}
          navigationParams={depositNavParams}
        />
      );
    }
    if (activeSubpage === 'withdrawal') {
      return (
        <WithdrawalPage
          onBack={() => setActiveSubpage(null)}
          onNavigateToWallet={() => setActiveSubpage('wallet')}
          onNavigateToRecords={() => setActiveSubpage('withdrawal-records')}
          onNavigateToDeposit={() => handleNavigateToDeposit()}
          onNavigateToService={() => {
            setActiveSubpage(null);
            setCurrentTab('service');
          }}
          onNavigateToMenu={handleOpenMenu}
        />
      );
    }
    if (activeSubpage === 'teams') {
      return (
        <TeamsPage
          onBack={() => setActiveSubpage(null)}
          onNavigateToInvite={() => setActiveSubpage('invite')}
        />
      );
    }
    if (activeSubpage === 'invite') {
      return <InvitePage onBack={() => setActiveSubpage(null)} />;
    }
    if (activeSubpage === 'wallet') {
      return <WalletManagementPage onBack={() => setActiveSubpage(null)} />;
    }
    if (activeSubpage === 'deposit-records') {
      return (
        <RecordsPage initialType="deposit" onBack={() => setActiveSubpage(null)} />
      );
    }
    if (activeSubpage === 'withdrawal-records') {
      return (
        <RecordsPage initialType="withdrawal" onBack={() => setActiveSubpage(null)} />
      );
    }
    return null;
  };

  const navItems = [
    { key: 'home' as const, label: t('home'), icon: Home },
    { key: 'service' as const, label: t('service'), icon: Headphones },
    { key: 'menu' as const, label: t('menu'), icon: ShoppingBag },
    { key: 'record' as const, label: t('record'), icon: Calendar },
    { key: 'mine' as const, label: t('mine'), icon: UserIcon },
  ];

  return (
    <div className="relative flex flex-col min-h-screen w-full bg-slate-100 select-none font-sans">
      {/* Main Full-Page Viewport — Primary tabs stay mounted so Menu/Task session never resets on navigation */}
      <div className="flex-1 w-full flex flex-col">
        {activeSubpage ? renderSubpage() : null}

        <div className={!activeSubpage && currentTab === 'home' ? 'flex-1 w-full' : 'hidden'}>
          <HomeTab
            onNavigate={(page) => {
              if (page === 'menu') {
                handleOpenMenu();
              } else if (page === 'service' || page === 'record' || page === 'mine') {
                setCurrentTab(page);
              } else if (page === 'deposit') {
                handleNavigateToDeposit();
              } else {
                setActiveSubpage(page);
              }
            }}
          />
        </div>

        <div className={!activeSubpage && currentTab === 'service' ? 'flex-1 w-full' : 'hidden'}>
          <ServiceTab />
        </div>

        <div className={!activeSubpage && currentTab === 'menu' ? 'flex-1 w-full' : 'hidden'}>
          <MenuTab
            menuVisitKey={menuVisitKey}
            onNavigateToRecord={() => setCurrentTab('record')}
            onNavigateToDeposit={handleNavigateToDeposit}
            onNavigateToWithdrawal={() => setActiveSubpage('withdrawal')}
            onNavigateToSupport={() => setCurrentTab('service')}
          />
        </div>

        <div className={!activeSubpage && currentTab === 'record' ? 'flex-1 w-full' : 'hidden'}>
          <RecordTab onNavigateToDeposit={handleNavigateToDeposit} />
        </div>

        <div className={!activeSubpage && currentTab === 'mine' ? 'flex-1 w-full' : 'hidden'}>
          <MineTab
            onNavigate={(page) => {
              if (page === 'menu') {
                handleOpenMenu();
              } else if (page === 'service' || page === 'record' || page === 'home') {
                setCurrentTab(page);
              } else if (page === 'deposit') {
                handleNavigateToDeposit();
              } else {
                setActiveSubpage(page);
              }
            }}
            onOpenAuth={() => setShowAuthModal(true)}
          />
        </div>
      </div>

      {/* Responsive Full-Width Bottom Navigation Bar */}
      {!activeSubpage && (
        <div className="sticky bottom-0 z-40 w-full bg-white border-t border-slate-200/80 px-2 md:px-8 py-1.5 shadow-lg">
          <div className="grid grid-cols-5 items-center w-full">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => {
                    if (item.key === 'menu') {
                      handleOpenMenu();
                    } else {
                      setCurrentTab(item.key);
                    }
                  }}
                  className="flex flex-col items-center justify-center py-1 transition-transform active:scale-95 group"
                >
                  <Icon
                    className={`w-5 h-5 transition-colors ${
                      isActive
                        ? 'text-amber-500 scale-105'
                        : 'text-slate-400 group-hover:text-slate-600'
                    }`}
                  />
                  <span
                    className={`text-[11px] font-medium mt-1 tracking-tight ${
                      isActive ? 'text-amber-500 font-bold' : 'text-slate-400'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Admin Message / Event Pop-up when customer opens account */}
      {unreadNotices.length > 0 && (() => {
        const activeNotice = unreadNotices[0];
        const typeLabel =
          activeNotice.eventType === 'inactivity_reminder'
            ? 'Activity Reminder'
            : activeNotice.eventType === 'event'
            ? 'Platform Event'
            : activeNotice.eventType === 'notice'
            ? 'Official Notice'
            : 'Message from Support';
        return (
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 animate-in fade-in select-none">
            <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden border border-amber-300">
              <div className="bg-gradient-to-r from-[#7a0a14] to-[#56060d] px-5 py-4 flex items-center justify-between text-white">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                    <Bell className="w-5 h-5 text-amber-300" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 block">
                      {typeLabel}
                    </span>
                    <h3 className="text-sm font-black line-clamp-2 leading-snug">{activeNotice.title}</h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleAcknowledgeNotice(activeNotice)}
                  aria-label="Close message"
                  className="p-1 rounded-full hover:bg-white/15 text-white/80 hover:text-white transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-3.5 text-left">
                  <p className="text-xs text-slate-800 font-medium leading-relaxed whitespace-pre-line">
                    {activeNotice.message}
                  </p>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 px-1">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span>{activeNotice.createdAt}</span>
                  </span>
                  {unreadNotices.length > 1 && (
                    <span className="font-bold text-[#7a0a14]">
                      1 of {unreadNotices.length} unread
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => handleAcknowledgeNotice(activeNotice)}
                    className="w-full py-3 rounded-xl bg-[#7a0a14] hover:bg-[#5e070e] text-white text-xs font-black transition-colors shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {unreadNotices.length > 1 ? 'Acknowledge & Next' : 'Acknowledge & Close'}
                    </span>
                  </button>

                  {unreadNotices.length > 1 && (
                    <button
                      type="button"
                      onClick={handleAcknowledgeAllNotices}
                      className="w-full py-2 text-[11px] font-bold text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      Mark all ({unreadNotices.length}) as read
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Global Auth Modal */}
      <AuthModal
        isOpen={showAuthModal || !currentUser}
        onClose={() => setShowAuthModal(false)}
        defaultMode="login"
      />
    </div>
  );
};
