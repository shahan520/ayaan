import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  Eye,
  EyeOff,
  Headphones,
  Lock,
  Shield,
  User,
  Users,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import { useApp } from '../../../context/AppContext';
import { GuestSupportChatModal, GuestSupportMode } from './GuestSupportChatModal';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  defaultMode?: 'login' | 'register';
}

export const AuthModal: React.FC<Props> = ({
  isOpen,
  onClose,
  defaultMode = 'login',
}) => {
  const { loginUser, registerUser, currentUser } = useApp();

  // Helper to extract invite code from URL parameters (?code=... or ?inviteCode=... or ?ref=...) or URL hash
  const getInviteCodeFromUrl = (): string => {
    if (typeof window === 'undefined') return '';
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const codeFromSearch =
        searchParams.get('code') ||
        searchParams.get('inviteCode') ||
        searchParams.get('ref');
      if (codeFromSearch) return codeFromSearch.trim().toUpperCase();

      if (window.location.hash && window.location.hash.includes('?')) {
        const hashQuery = window.location.hash.substring(window.location.hash.indexOf('?') + 1);
        const hashParams = new URLSearchParams(hashQuery);
        const codeFromHash =
          hashParams.get('code') ||
          hashParams.get('inviteCode') ||
          hashParams.get('ref');
        if (codeFromHash) return codeFromHash.trim().toUpperCase();
      }
    } catch {}
    return '';
  };

  const initialInviteCode = getInviteCodeFromUrl();
  const [mode, setMode] = useState<'login' | 'register'>(
    initialInviteCode ? 'register' : defaultMode
  );

  // Login form state
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register form state
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegConfirmPassword, setShowRegConfirmPassword] = useState(false);
  const [regInviteCode, setRegInviteCode] = useState(initialInviteCode);

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Auto-sync when URL changes or on initial mount
  React.useEffect(() => {
    const code = getInviteCodeFromUrl();
    if (code) {
      setRegInviteCode(code);
      setMode('register');
    }
  }, []);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [supportModalMode, setSupportModalMode] = useState<GuestSupportMode>('support');

  const openSupportChat = (targetMode: GuestSupportMode) => {
    setSupportModalMode(targetMode);
    setSupportModalOpen(true);
  };

  if (!isOpen) return null;

  // Validation readiness check for Register Confirm button
  const isRegisterReady =
    regUsername.trim().length >= 3 &&
    regPassword.length >= 6 &&
    regConfirmPassword.length >= 6 &&
    regPassword === regConfirmPassword &&
    regInviteCode.trim().length > 0;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError('');

    if (!loginIdentifier.trim()) {
      setError('Please enter your username');
      return;
    }
    if (!loginPassword) {
      setError('Please enter your password');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await loginUser(loginIdentifier.trim(), loginPassword);
      if (res.success) {
        onClose();
      } else {
        setError(res.message || 'Invalid username or password.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError('');

    if (!regUsername.trim()) {
      setError('Please enter a username (min 3 chars).');
      return;
    }
    if (regUsername.trim().length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    if (!regPassword || regPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!regInviteCode.trim()) {
      setError('Invite code is required to register.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await registerUser(regUsername.trim(), regPassword, regInviteCode.trim());
      if (res.success) {
        setSuccessMsg(res.message || 'Account created successfully! Logging you in...');
        setTimeout(() => {
          onClose();
          setSuccessMsg('');
        }, 1500);
      } else {
        setError(res.message || 'Registration failed.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 backdrop-blur-xs">
      <div className="min-h-dvh w-full flex flex-col items-center justify-center px-3.5 py-4 sm:p-6">
        <div className="w-full max-w-[400px] sm:max-w-[430px] lg:max-w-[450px] bg-gradient-to-b from-[#4a121e] via-[#380b16] to-[#25050e] rounded-[28px] sm:rounded-[32px] shadow-2xl overflow-hidden border border-white/10 flex flex-col relative animate-in fade-in zoom-in-95 duration-200">

          {/* Header Section */}
          <div className="pt-5 pb-5 sm:pt-7 sm:pb-6 px-5 sm:px-6 text-center relative">
            {/* Back button (Only in Register mode, matching screenshot) */}
            {mode === 'register' && (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className="absolute top-4 left-4 sm:left-5 w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 active:scale-95 flex items-center justify-center text-white transition-all cursor-pointer"
                title="Back to Login"
              >
                <ChevronLeft className="w-5 h-5 -ml-0.5 text-white" />
              </button>
            )}

            {/* Dismiss button if user is already logged in and just switched */}
            {currentUser && (
              <button
                type="button"
                onClick={onClose}
                className="absolute top-4 right-4 sm:right-5 w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 active:scale-95 flex items-center justify-center text-white transition-all cursor-pointer"
                title="Close"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            )}

            {/* Circular Logo with Soft Glowing Outer Border */}
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white p-2 mx-auto mb-2.5 sm:mb-3 flex items-center justify-center border border-white/40 shadow-md overflow-hidden">
              <img
                src="/assets/aistudio/D217d10797D9867123be63C3807Ab91e33301c2c94448713bfa4b0d9f3e7e32a_75c1958b.jpg"
                alt="WorldexaGlobal Logo"
                className="w-full h-full object-contain rounded-full"
              />
            </div>

            {/* Title and Subtitle */}
            {mode === 'login' ? (
              <>
                <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">WorldexaGlobal</h1>
                <p className="text-xs text-white/80 mt-1 font-normal tracking-wide">
                  Secure · Fast · Reliable
                </p>
              </>
            ) : (
              <>
                <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Create Account</h1>
                <p className="text-xs text-white/80 mt-1 font-normal tracking-wide">
                  WorldexaGlobal · Invite code required to register
                </p>
              </>
            )}
          </div>

          {/* White Card Section */}
          <div className="bg-white rounded-t-[26px] sm:rounded-t-[30px] rounded-b-[24px] sm:rounded-b-[28px] p-5 sm:p-7 shadow-2xl mx-1.5 mb-1.5 space-y-3.5 sm:space-y-4">
          {/* Notification Banners */}
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-start gap-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span className="font-medium">{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-start gap-2 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span className="font-medium">{successMsg}</span>
            </div>
          )}

          {/* LOGIN VIEW */}
          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              {/* Username field */}
              <div>
                <label className="text-xs font-semibold text-slate-400 block mb-1.5">
                  Username
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4 text-slate-400" />
                  </div>
                  <input
                    type="text"
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="Enter your username"
                    className="w-full pl-10 pr-3.5 py-3 text-sm text-slate-800 placeholder:text-slate-400 bg-white border border-slate-200 rounded-xl focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-colors"
                  />
                </div>
              </div>

              {/* Password field */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 mb-1.5">
                  <label className="text-xs font-semibold text-slate-400">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => openSupportChat('recovery')}
                    className="text-[11px] font-semibold text-[#e08920] hover:text-[#cf7b19] hover:underline transition-colors cursor-pointer"
                  >
                    Forgot Password? Contact Customer Service
                  </button>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4 text-slate-400" />
                  </div>
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-10 py-3 text-sm text-slate-800 placeholder:text-slate-400 bg-white border border-slate-200 rounded-xl focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword(!showLoginPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                  >
                    {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Primary Action Button: Gold/Orange Login */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3.5 bg-[#e08920] hover:bg-[#cf7b19] disabled:opacity-60 active:scale-[0.99] text-white font-bold text-base rounded-xl shadow-lg shadow-amber-500/25 transition-all cursor-pointer"
              >
                {isSubmitting ? 'Logging in...' : 'Login'}
              </button>

              {/* Footer Link: Don't have an account? Register */}
              <div className="text-center text-xs text-slate-500 font-medium pt-1">
                Don't have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                  }}
                  className="text-[#e08920] font-bold hover:underline cursor-pointer"
                >
                  Register
                </button>
              </div>

              {/* Customer Service Entry */}
              <div className="pt-0.5 flex justify-center">
                <button
                  type="button"
                  onClick={() => openSupportChat('support')}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-amber-50/70 border border-slate-200 hover:border-amber-300 text-xs font-semibold text-slate-600 hover:text-[#b45309] transition-colors cursor-pointer"
                >
                  <Headphones className="w-3.5 h-3.5 text-[#e08920]" />
                  <span>Customer Service</span>
                </button>
              </div>
            </form>
          ) : (
            /* CREATE ACCOUNT / REGISTRATION VIEW */
            <form onSubmit={handleRegister} className="space-y-3.5">
              {/* Username field */}
              <div>
                <label className="text-xs font-semibold text-slate-400 block mb-1">
                  Username
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4 text-slate-400" />
                  </div>
                  <input
                    type="text"
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value)}
                    placeholder="Min 3 chars"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 bg-white border border-slate-200 rounded-xl focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-colors"
                  />
                </div>
              </div>

              {/* Password field */}
              <div>
                <label className="text-xs font-semibold text-slate-400 block mb-1">
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4 text-slate-400" />
                  </div>
                  <input
                    type={showRegPassword ? 'text' : 'password'}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Min 6 chars"
                    className="w-full pl-10 pr-10 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 bg-white border border-slate-200 rounded-xl focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPassword(!showRegPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                  >
                    {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Confirm Password field */}
              <div>
                <label className="text-xs font-semibold text-slate-400 block mb-1">
                  Confirm Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Shield className="w-4 h-4 text-slate-400" />
                  </div>
                  <input
                    type={showRegConfirmPassword ? 'text' : 'password'}
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full pl-10 pr-10 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 bg-white border border-slate-200 rounded-xl focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegConfirmPassword(!showRegConfirmPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                  >
                    {showRegConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Invite Code * field */}
              <div>
                <label className="text-xs font-semibold text-slate-400 block mb-1">
                  Invite Code <span className="text-red-500 font-bold">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Users className="w-4 h-4 text-slate-400" />
                  </div>
                  <input
                    type="text"
                    value={regInviteCode}
                    onChange={(e) => setRegInviteCode(e.target.value.toUpperCase())}
                    placeholder="Enter invite code"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm font-medium uppercase text-slate-800 placeholder:text-slate-400 bg-white border border-slate-200 rounded-xl focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-colors"
                  />
                </div>
              </div>

              {/* Primary Action Button: Confirm */}
              <button
                type="submit"
                disabled={!isRegisterReady || isSubmitting}
                className={`w-full py-3.5 font-bold text-sm rounded-xl transition-all cursor-pointer ${
                  isRegisterReady && !isSubmitting
                    ? 'bg-[#e08920] hover:bg-[#cf7b19] active:scale-[0.99] text-white shadow-lg shadow-amber-500/25'
                    : 'bg-slate-200 hover:bg-slate-300 text-slate-400 cursor-not-allowed'
                }`}
              >
                {isSubmitting ? 'Creating Account...' : 'Confirm'}
              </button>

              {/* Footer Link: Already have an account? Login */}
              <div className="text-center text-xs text-slate-500 font-medium pt-1">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                  }}
                  className="text-[#e08920] font-bold hover:underline cursor-pointer"
                >
                  Login
                </button>
              </div>

              {/* Customer Service Entry */}
              <div className="pt-0.5 flex justify-center">
                <button
                  type="button"
                  onClick={() => openSupportChat('support')}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-amber-50/70 border border-slate-200 hover:border-amber-300 text-xs font-semibold text-slate-600 hover:text-[#b45309] transition-colors cursor-pointer"
                >
                  <Headphones className="w-3.5 h-3.5 text-[#e08920]" />
                  <span>Customer Service</span>
                </button>
              </div>
            </form>
          )}
        </div>
        </div>
      </div>

      {/* Pre-login Customer Service & Password Recovery Chat Modal */}
      <GuestSupportChatModal
        isOpen={supportModalOpen}
        onClose={() => setSupportModalOpen(false)}
        initialMode={supportModalMode}
        prefillIdentifier={mode === 'login' ? loginIdentifier : regUsername}
      />
    </div>
  );
};
