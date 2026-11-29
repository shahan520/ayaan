import { ArrowLeft, Check, CheckCircle2, Copy, Edit3, Lock, Trash2, Wallet } from 'lucide-react';
import React, { useState } from 'react';
import { useApp } from '../../../context/AppContext';

interface Props {
  onBack: () => void;
}

export const WalletManagementPage: React.FC<Props> = ({ onBack }) => {
  const { currentUser, bindWallet, removeWallet } = useApp();
  const [isEditing, setIsEditing] = useState(false);
  const [walletName, setWalletName] = useState('');
  const [walletAddress, setWalletAddress] = useState('');
  const [accountName, setAccountName] = useState('');
  const [protocol, setProtocol] = useState<'TRC-20' | 'ERC-20' | 'BEP-20'>('TRC-20');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [copied, setCopied] = useState(false);

  const isDemoAccount =
    currentUser?.isDemoAccount === true || currentUser?.referredBy === 'ADMIN_DEMO';
  const hasBoundWallet = Boolean(
    currentUser?.wallet &&
    typeof currentUser.wallet.walletAddress === 'string' &&
    currentUser.wallet.walletAddress.trim().length > 0
  );
  const isAccountLocked = !isDemoAccount && currentUser?.isLockedAccount === true;

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isAccountLocked) {
      setError('Your account is locked by Administrator. Please contact Customer Service.');
      return;
    }

    if (!walletName.trim()) {
      setError('Please enter a wallet name.');
      return;
    }
    if (!walletAddress.trim()) {
      setError(`Please enter a ${protocol} wallet address.`);
      return;
    }
    if (protocol === 'TRC-20' && (!walletAddress.trim().startsWith('T') || walletAddress.trim().length < 30)) {
      setError('Invalid TRC-20 address format. Address must begin with "T".');
      return;
    }
    if ((protocol === 'ERC-20' || protocol === 'BEP-20') && walletAddress.trim().length < 20) {
      setError(`Please enter a valid ${protocol} wallet address.`);
      return;
    }
    if (!accountName.trim()) {
      setError('Please enter account holder name.');
      return;
    }

    const res = bindWallet({
      walletName: walletName.trim(),
      protocol,
      walletAddress: walletAddress.trim(),
      accountName: accountName.trim(),
    });

    if (res.success) {
      setIsEditing(false);
      setWalletName('');
      setWalletAddress('');
      setAccountName('');
      setSuccessMsg(res.message || 'TRC-20 wallet saved.');
    } else {
      setError(res.message || 'Binding failed');
    }
  };

  const handleRemoveDemoWallet = () => {
    setError('');
    setSuccessMsg('');
    const res = removeWallet();
    if (res.success) {
      setIsEditing(false);
      setWalletName('');
      setWalletAddress('');
      setAccountName('');
      setSuccessMsg(res.message || 'TRC-20 wallet address removed.');
    } else {
      setError(res.message || 'Unable to remove wallet.');
    }
  };

  return (
    <div className="min-h-full w-full bg-slate-50 flex flex-col">
      {/* Top App Bar */}
      <div className="bg-white sticky top-0 z-20 flex items-center px-4 md:px-8 py-3 border-b border-slate-200 w-full">
        <button
          onClick={onBack}
          className="p-1 -ml-1 text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="flex-1 text-center font-bold text-slate-800 text-base pr-4">
          Wallet management
        </h1>
      </div>

      <div className="p-4 md:p-8 flex-1 flex flex-col space-y-4 w-full">
        {/* Category Pill */}
        <div>
          <span className="inline-block px-3 py-1 bg-[#5c3439] text-white text-xs font-medium rounded-md shadow-xs">
            virtual currency
          </span>
        </div>

        {successMsg && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center justify-between gap-2">
            <span>{successMsg}</span>
            <button
              type="button"
              onClick={() => setSuccessMsg('')}
              className="text-emerald-700 hover:text-emerald-950 font-bold cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Existing Bound Wallet Card */}
        {hasBoundWallet && currentUser?.wallet && !isEditing ? (
          <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-red-50 flex items-center justify-center text-red-600">
                  <Wallet className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900 text-sm">
                    {currentUser.wallet.walletName}
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    Protocol: {currentUser.wallet.protocol}
                  </span>
                </div>
              </div>
              <span className="text-xs text-emerald-600 font-medium flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded-sm">
                <CheckCircle2 className="w-3.5 h-3.5" /> Bound
              </span>
            </div>

            <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Address</span>
                <button
                  onClick={() => handleCopy(currentUser.wallet!.walletAddress)}
                  className="text-red-700 hover:text-red-800 flex items-center gap-1 font-medium"
                >
                  {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className="font-mono text-xs text-slate-800 break-all select-all">
                {currentUser.wallet.walletAddress}
              </p>
            </div>

            <div className="flex justify-between text-xs text-slate-500 pt-1">
              <span>Account: {currentUser.wallet.accountName}</span>
              <span>Bound: {(currentUser.wallet.boundAt || '').substring(0, 10)}</span>
            </div>

            {/* DEMO ACCOUNT ACTIONS OR ADMIN-ONLY ADDRESS LOCK */}
            {isDemoAccount ? (
              <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setSuccessMsg('');
                    setWalletName(currentUser.wallet?.walletName || 'TRC-20 Wallet');
                    setAccountName(currentUser.wallet?.accountName || currentUser.username);
                    setWalletAddress(currentUser.wallet?.walletAddress || '');
                    setProtocol(currentUser.wallet?.protocol || 'TRC-20');
                    setIsEditing(true);
                  }}
                  className="flex-1 py-2.5 px-3 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Change TRC-20 Address</span>
                </button>
                <button
                  type="button"
                  onClick={handleRemoveDemoWallet}
                  className="flex-1 py-2.5 px-3 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove Address</span>
                </button>
              </div>
            ) : (
              <div className="mt-3 p-3.5 bg-amber-50/90 rounded-xl border border-amber-200/90 text-left space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-amber-950 font-bold text-xs">
                    <Lock className="w-3.5 h-3.5 text-amber-700" />
                    <span>{currentUser.wallet.protocol} Address Locked</span>
                  </div>
                  <span className="text-[10px] bg-amber-200/80 text-amber-900 font-bold px-2 py-0.5 rounded-full">
                    Admin-Only Reset
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  For asset protection and anti-tamper security, your receiving withdrawal address is locked after initial setup. If you made an error during setup, please contact Customer Service or an Administrator to request an address reset.
                </p>
              </div>
            )}
          </div>
        ) : null}

        {/* Add/Edit e-wallet form or button */}
        {!hasBoundWallet && !isEditing ? (
          <div className="space-y-3">
            {isAccountLocked ? (
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 font-semibold flex items-center gap-2">
                <Lock className="w-4 h-4 text-rose-700 shrink-0" />
                <span>Your account is currently locked by Administrator. Contact Customer Service to unlock wallet setup.</span>
              </div>
            ) : null}
            <button
              onClick={() => {
                if (isAccountLocked) {
                  setError('Your account is locked by Administrator. Please contact Customer Service.');
                  return;
                }
                setError('');
                setSuccessMsg('');
                setIsEditing(true);
              }}
              className="w-full py-3 bg-[#694248] hover:bg-[#7b4f56] text-white text-sm font-medium rounded-lg transition-colors shadow-xs cursor-pointer"
            >
              Add e-wallet
            </button>
            <p className="text-xs text-slate-400">Tips: Bind at most 1 group accounts.</p>
          </div>
        ) : null}

        {/* Form view matching image_05a80938.png */}
        {isEditing && (
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs divide-y divide-slate-100 space-y-4">
            <h2 className="font-bold text-[#000000] text-sm pb-1">
              {hasBoundWallet ? 'Change E-Wallet' : 'Add E-Wallet'}
            </h2>

            {error && (
              <div className="p-3 bg-red-50 text-red-700 border border-red-200 rounded-xl text-xs font-semibold">
                {error}
              </div>
            )}

            <div className="space-y-1.5 pt-3">
              <label className="text-xs font-semibold text-slate-500 block">Wallet name</label>
              <input
                type="text"
                value={walletName}
                onChange={(e) => setWalletName(e.target.value)}
                placeholder="Enter wallet name"
                className="w-full px-3 py-2.5 text-sm font-bold text-[#000000] placeholder:text-slate-400 bg-white border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#d97706] focus:border-[#d97706]"
              />
            </div>

            <div className="space-y-1.5 pt-3">
              <label className="text-xs font-semibold text-slate-500 block">Names</label>
              <input
                type="text"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="Enter your name"
                className="w-full px-3 py-2.5 text-sm font-bold text-[#000000] placeholder:text-slate-400 bg-white border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#d97706] focus:border-[#d97706]"
              />
            </div>

            <div className="space-y-1.5 pt-3">
              <label className="text-xs font-semibold text-slate-500 block">Wallet address</label>
              <input
                type="text"
                value={walletAddress}
                onChange={(e) => setWalletAddress(e.target.value)}
                placeholder="Enter wallet address"
                className="w-full px-3 py-2.5 text-sm font-mono font-bold text-[#000000] placeholder:text-slate-400 bg-white border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#d97706] focus:border-[#d97706]"
              />
            </div>

            <div className="space-y-2 pt-3">
              <label className="text-xs font-semibold text-slate-500 block">
                Virtual Currency Protocol
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['TRC-20', 'ERC-20', 'BEP-20'] as const).map((proto) => (
                  <button
                    key={proto}
                    type="button"
                    onClick={() => setProtocol(proto)}
                    className={`py-2 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                      protocol === proto
                        ? 'border-[#d97706] bg-amber-50/70 text-[#d97706] shadow-2xs'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {proto}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 space-y-2">
              <button
                type="submit"
                className="w-full py-3.5 bg-[#d97706] hover:bg-[#b45309] text-white font-black text-sm rounded-xl transition-all shadow-md active:scale-[0.99] cursor-pointer"
              >
                OK
              </button>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="w-full py-2 text-slate-500 hover:text-black font-semibold text-xs transition-colors cursor-pointer text-center"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
