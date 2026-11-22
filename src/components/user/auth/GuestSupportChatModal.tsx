import {
  AlertCircle,
  CheckCheck,
  KeyRound,
  Loader2,
  MessageSquare,
  Paperclip,
  RotateCcw,
  Send,
  User,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChatMessage } from '../../../types';
import {
  connectChatWebSocket,
  fetchChatMessages,
  markChatRead,
  resolveChatMediaUrl,
  sendChatMessage,
  uploadChatImage,
} from '../../../utils/chatClient';

export type GuestSupportMode = 'recovery' | 'support';

interface GuestSupportSession {
  sessionUid: string;
  accountIdentifier: string;
  topic: GuestSupportMode;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: GuestSupportMode;
  prefillIdentifier?: string;
}

const GUEST_SESSION_STORAGE_KEY = 'worldexaglobal_guest_support_session';

const loadSavedGuestSession = (): GuestSupportSession | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(GUEST_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.sessionUid === 'string' && parsed.sessionUid.trim()) {
      return {
        sessionUid: parsed.sessionUid.trim(),
        accountIdentifier: String(parsed.accountIdentifier || 'Guest Visitor').trim(),
        topic: parsed.topic === 'recovery' ? 'recovery' : 'support',
      };
    }
  } catch {}
  return null;
};

const saveGuestSession = (session: GuestSupportSession | null) => {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      localStorage.removeItem(GUEST_SESSION_STORAGE_KEY);
    } else {
      localStorage.setItem(GUEST_SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {}
};

const formatMessageTime = (iso?: string): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const buildThreadDisplayName = (topic: GuestSupportMode, identifier: string): string => {
  if (topic === 'recovery') {
    return `Password Recovery: ${identifier}`;
  }
  return identifier === 'Guest Visitor' ? 'Guest Support Visitor' : `${identifier} (Pre-Login)`;
};

export const GuestSupportChatModal: React.FC<Props> = ({
  isOpen,
  onClose,
  initialMode = 'support',
  prefillIdentifier = '',
}) => {
  const [session, setSession] = useState<GuestSupportSession | null>(() => loadSavedGuestSession());
  const [step, setStep] = useState<'intake' | 'chat'>('intake');
  const [topic, setTopic] = useState<GuestSupportMode>(initialMode);
  const [identifierInput, setIdentifierInput] = useState(prefillIdentifier);
  const [initialNote, setInitialNote] = useState('');
  const [intakeError, setIntakeError] = useState('');
  const [isStarting, setIsStarting] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoadingChat, setIsLoadingChat] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [pendingAttachment, setPendingAttachment] = useState<{
    imageUrl: string;
    fileName: string;
  } | null>(null);
  const [previewLightboxUrl, setPreviewLightboxUrl] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;

  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
  }, []);

  // Sync modal step whenever opened
  useEffect(() => {
    if (!isOpen) return;
    const saved = loadSavedGuestSession();
    setSession(saved);
    setIntakeError('');
    setChatError(null);
    setTopic(initialMode);

    const trimmedPrefill = prefillIdentifier.trim();
    if (saved) {
      const sameUser =
        !trimmedPrefill ||
        saved.accountIdentifier.toLowerCase() === trimmedPrefill.toLowerCase();
      if (sameUser && (initialMode === 'support' || saved.topic === 'recovery')) {
        setStep('chat');
      } else {
        setIdentifierInput(trimmedPrefill || '');
        setInitialNote('');
        setStep('intake');
      }
    } else {
      setIdentifierInput(trimmedPrefill || '');
      setInitialNote('');
      setStep('intake');
    }
  }, [isOpen, initialMode, prefillIdentifier]);

  const loadHistory = useCallback(
    async (uid: string) => {
      setIsLoadingChat(true);
      try {
        const history = await fetchChatMessages(uid);
        setChatError(null);
        setMessages(history);
        if (isOpenRef.current) {
          const hasUnread = history.some((m) => m.sender === 'admin' && !m.readByUser);
          if (hasUnread) {
            await markChatRead(uid, 'user');
            setMessages((prev) =>
              prev.map((m) => (m.sender === 'admin' ? { ...m, readByUser: true } : m))
            );
          }
          scrollToBottom();
        }
      } catch (err) {
        if (isOpenRef.current) {
          setChatError(
            err instanceof Error
              ? err.message
              : 'Unable to load chat history right now. Please try again.'
          );
        }
      } finally {
        setIsLoadingChat(false);
      }
    },
    [scrollToBottom]
  );

  // Connect live WebSocket when viewing an active guest/recovery chat session
  useEffect(() => {
    if (!isOpen || step !== 'chat' || !session?.sessionUid) return;
    const uid = session.sessionUid;
    loadHistory(uid);

    const disconnect = connectChatWebSocket({
      role: 'user',
      userUid: uid,
      onMessage: (msg) => {
        if (String(msg.userUid) !== String(uid)) return;
        setMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev, msg];
        });

        if (isOpenRef.current) {
          if (msg.sender === 'admin') {
            markChatRead(uid, 'user');
            setMessages((prev) =>
              prev.map((m) => (m.id === msg.id ? { ...m, readByUser: true } : m))
            );
          }
          scrollToBottom();
        }
      },
      onRead: (targetUid, reader) => {
        if (String(targetUid) !== String(uid)) return;
        if (reader === 'admin') {
          setMessages((prev) =>
            prev.map((m) => (m.sender === 'user' ? { ...m, readByAdmin: true } : m))
          );
        }
      },
      onReconnect: () => {
        loadHistory(uid);
      },
    });

    return () => disconnect();
  }, [isOpen, step, session?.sessionUid, loadHistory, scrollToBottom]);

  if (!isOpen) return null;

  const handleStartSupportSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isStarting) return;
    setIntakeError('');

    const cleanIdentifier = identifierInput.trim();
    if (topic === 'recovery' && !cleanIdentifier) {
      setIntakeError('Please enter your Username, UID, or phone number so we can locate your account.');
      return;
    }

    const resolvedIdentifier = cleanIdentifier || 'Guest Visitor';
    const prefix = topic === 'recovery' ? 'REC' : 'GUEST';
    const sessionUid = `${prefix}_${Math.floor(100000 + Math.random() * 900000)}_${Date.now()
      .toString(36)
      .slice(-3)
      .toUpperCase()}`;

    const newSession: GuestSupportSession = {
      sessionUid,
      accountIdentifier: resolvedIdentifier,
      topic,
    };

    const customNote = initialNote.trim();
    const taggedMessage =
      topic === 'recovery'
        ? `[Password Recovery Request - Username: ${resolvedIdentifier}]\n${
            customNote || 'I forgot my password and need assistance resetting my login password.'
          }`
        : `[Pre-Login Support - Username: ${resolvedIdentifier}]\n${
            customNote || 'Hello, I need assistance from Customer Service.'
          }`;

    setIsStarting(true);
    try {
      const savedMsg = await sendChatMessage({
        id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        userUid: sessionUid,
        username: buildThreadDisplayName(topic, resolvedIdentifier),
        sender: 'user',
        text: taggedMessage,
      });
      saveGuestSession(newSession);
      setSession(newSession);
      setMessages([savedMsg]);
      setStep('chat');
      setInitialNote('');
      scrollToBottom();
    } catch (err) {
      setIntakeError(
        err instanceof Error
          ? err.message
          : 'Unable to connect to Customer Service right now. Please try again.'
      );
    } finally {
      setIsStarting(false);
    }
  };

  const handleResetSession = () => {
    saveGuestSession(null);
    setSession(null);
    setMessages([]);
    setPendingAttachment(null);
    setChatError(null);
    setIdentifierInput(prefillIdentifier.trim() || '');
    setInitialNote('');
    setStep('intake');
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !session) return;

    setChatError(null);
    setIsUploadingImage(true);
    try {
      const uploaded = await uploadChatImage(file);
      setPendingAttachment(uploaded);
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : 'Unable to upload image. Please try again.'
      );
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = inputText.trim();
    if ((!text && !pendingAttachment) || !session || isSending || isUploadingImage) return;

    setChatError(null);
    setIsSending(true);
    const clientMsgId = `chat_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      const saved = await sendChatMessage({
        id: clientMsgId,
        userUid: session.sessionUid,
        username: buildThreadDisplayName(session.topic, session.accountIdentifier),
        sender: 'user',
        text,
        imageUrl: pendingAttachment?.imageUrl,
        imageName: pendingAttachment?.fileName,
      });
      setMessages((prev) => {
        if (prev.some((m) => m.id === saved.id)) return prev;
        return [...prev, saved];
      });
      setInputText('');
      setPendingAttachment(null);
      scrollToBottom();
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to send message. Please try again.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-xs p-3 md:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg h-[580px] max-h-[90dvh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150"
      >
        {/* Header matching WorldexaGlobal Official Live Support Desk */}
        <div className="bg-gradient-to-r from-[#680b18] via-[#8b0000] to-[#5a0914] text-white p-3.5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-white p-1 overflow-hidden shrink-0 border border-white/30">
              <img
                src="/assets/aistudio/a4.e7293f5f_d901c643.png"
                alt="Customer Service Agent"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm leading-tight truncate">
                WorldexaGlobal Customer Service
              </h3>
              <span className="text-[10px] text-emerald-300 font-medium block">
                ● Live Support · Account & Password Help
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white text-xs px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors flex items-center gap-1 cursor-pointer shrink-0"
            aria-label="Close customer service chat"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
        </div>

        {step === 'intake' ? (
          /* PRE-CHAT IDENTIFICATION FORM */
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-slate-50 flex flex-col justify-between">
            <form onSubmit={handleStartSupportSession} className="space-y-4">
              {/* Official Greeting Banner */}
              <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs space-y-1.5">
                <p className="text-xs font-bold text-slate-800">
                  Welcome to WorldexaGlobal Official Customer Service
                </p>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Enter your account details below to connect directly with a live support agent for password recovery or login assistance.
                </p>
              </div>

              {/* Topic Selector */}
              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
                  How can we help?
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTopic('recovery');
                      setIntakeError('');
                    }}
                    className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      topic === 'recovery'
                        ? 'bg-[#8b0000] text-white border-[#8b0000] shadow-xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <KeyRound className="w-3.5 h-3.5 shrink-0" />
                    <span>Password Recovery</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTopic('support');
                      setIntakeError('');
                    }}
                    className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      topic === 'support'
                        ? 'bg-[#8b0000] text-white border-[#8b0000] shadow-xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                    <span>General Support</span>
                  </button>
                </div>
              </div>

              {intakeError && (
                <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span className="font-medium">{intakeError}</span>
                </div>
              )}

              {/* Account Identifier Field */}
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                  Username, UID, or Phone{' '}
                  {topic === 'recovery' ? (
                    <span className="text-red-500 font-bold">*</span>
                  ) : (
                    <span className="text-slate-400 font-normal">(Optional)</span>
                  )}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={identifierInput}
                    onChange={(e) => setIdentifierInput(e.target.value)}
                    placeholder="e.g. johndoe or UID 123456"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 bg-white border border-slate-200 rounded-xl focus:outline-hidden focus:border-[#8b0000] focus:ring-1 focus:ring-[#8b0000] transition-colors"
                    autoFocus
                  />
                </div>
              </div>

              {/* Optional Initial Message */}
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                  Message to Support <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <textarea
                  rows={3}
                  value={initialNote}
                  onChange={(e) => setInitialNote(e.target.value)}
                  placeholder={
                    topic === 'recovery'
                      ? 'I forgot my password and need help resetting my login password.'
                      : 'Tell us how our support team can assist you...'
                  }
                  className="w-full px-3.5 py-2.5 text-xs text-slate-800 placeholder:text-slate-400 bg-white border border-slate-200 rounded-xl focus:outline-hidden focus:border-[#8b0000] focus:ring-1 focus:ring-[#8b0000] transition-colors resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={isStarting}
                className="w-full py-3 bg-[#e08920] hover:bg-[#cf7b19] disabled:opacity-60 active:scale-[0.99] text-white font-bold text-sm rounded-xl shadow-md shadow-amber-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {isStarting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Connecting to Agent...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>
                      {topic === 'recovery'
                        ? 'Send Password Recovery Request'
                        : 'Start Live Support Chat'}
                    </span>
                  </>
                )}
              </button>

              {session && (
                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => setStep('chat')}
                    className="text-[11px] font-semibold text-[#8b0000] hover:underline cursor-pointer"
                  >
                    Resume previous chat ({session.accountIdentifier})
                  </button>
                </div>
              )}
            </form>
          </div>
        ) : (
          /* LIVE TWO-WAY SUPPORT CHAT VIEW */
          <>
            {/* Session Info Sub-bar */}
            <div className="px-3.5 py-2 bg-amber-50/80 border-b border-amber-200/70 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="px-2 py-0.5 rounded-md bg-[#8b0000]/10 text-[#8b0000] text-[10px] font-bold shrink-0">
                  {session?.topic === 'recovery' ? 'Password Recovery' : 'Support'}
                </span>
                <span className="text-[11px] font-semibold text-slate-700 truncate">
                  {session?.accountIdentifier}
                </span>
              </div>
              <button
                type="button"
                onClick={handleResetSession}
                className="text-[11px] font-semibold text-slate-500 hover:text-[#8b0000] flex items-center gap-1 shrink-0 cursor-pointer"
                title="Start a new support inquiry"
              >
                <RotateCcw className="w-3 h-3" />
                <span>New Inquiry</span>
              </button>
            </div>

            {/* Chat Body */}
            <div className="flex-1 p-3.5 overflow-y-auto space-y-3 bg-slate-50 text-xs">
              {/* Persistent Greeting Card */}
              <div className="flex flex-col items-start">
                <div className="max-w-[88%] p-2.5 rounded-xl bg-white text-slate-800 border border-slate-200 rounded-bl-none shadow-xs leading-relaxed">
                  Hello <span className="font-semibold">{session?.accountIdentifier}</span>! Welcome to WorldexaGlobal Official Customer Service. Your{' '}
                  {session?.topic === 'recovery' ? 'password recovery request' : 'inquiry'} is live—an administrator will reply directly here.
                </div>
                <span className="text-[9px] text-slate-400 mt-1 px-1">Official Support</span>
              </div>

              {isLoadingChat && messages.length === 0 && (
                <div className="text-center text-slate-400 py-4 text-[11px]">
                  Loading conversation history...
                </div>
              )}

              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  {m.sender === 'admin' && (
                    <span className="text-[10px] font-semibold text-slate-500 mb-0.5 px-1">
                      {m.adminName || 'Customer Support'}
                    </span>
                  )}
                  <div
                    className={`max-w-[82%] p-2.5 rounded-xl whitespace-pre-wrap break-words ${
                      m.sender === 'user'
                        ? 'bg-[#8b0000] text-white rounded-br-none'
                        : 'bg-white text-slate-800 border border-slate-200 rounded-bl-none shadow-xs'
                    }`}
                  >
                    {m.imageUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewLightboxUrl(resolveChatMediaUrl(m.imageUrl))}
                        className="block rounded-lg overflow-hidden border border-black/15 hover:opacity-95 transition-opacity cursor-pointer"
                        title="Click to view full image"
                      >
                        <img
                          src={resolveChatMediaUrl(m.imageUrl)}
                          alt={m.imageName || 'Uploaded screenshot'}
                          className="max-w-full max-h-56 object-contain bg-black/5"
                        />
                      </button>
                    )}
                    {m.text && <div className={m.imageUrl ? 'mt-1.5' : ''}>{m.text}</div>}
                  </div>
                  <div className="flex items-center gap-1 text-[9px] text-slate-400 mt-1 px-1">
                    <span>{formatMessageTime(m.timestamp)}</span>
                    {m.sender === 'user' && (
                      <CheckCheck
                        className={`w-3 h-3 ${
                          m.readByAdmin ? 'text-emerald-600' : 'text-slate-300'
                        }`}
                      />
                    )}
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {chatError && (
              <div className="px-3 py-2 bg-red-50 border-t border-red-200 text-red-700 text-[11px] font-medium flex items-center justify-between gap-2">
                <span>{chatError}</span>
                <button
                  type="button"
                  onClick={() => setChatError(null)}
                  className="text-red-500 hover:text-red-800 font-bold px-1 cursor-pointer"
                  aria-label="Dismiss error"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Pending Attachment Preview */}
            {(pendingAttachment || isUploadingImage) && (
              <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
                {isUploadingImage ? (
                  <div className="flex items-center gap-2 text-[11px] text-slate-600 font-medium">
                    <Loader2 className="w-4 h-4 animate-spin text-[#8b0000]" />
                    <span>Uploading image...</span>
                  </div>
                ) : (
                  pendingAttachment && (
                    <>
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={resolveChatMediaUrl(pendingAttachment.imageUrl)}
                          alt={pendingAttachment.fileName}
                          className="w-10 h-10 rounded-lg object-cover border border-slate-300 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-slate-800 truncate">
                            {pendingAttachment.fileName}
                          </p>
                          <p className="text-[10px] text-emerald-600 font-medium">
                            Image attached · Ready to send
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPendingAttachment(null)}
                        className="p-1 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        title="Remove attachment"
                        aria-label="Remove attachment"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </>
                  )
                )}
              </div>
            )}

            {/* Chat Input */}
            <form
              onSubmit={handleSendMessage}
              className="p-2.5 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/*"
                onChange={handleFileSelected}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isSending || isUploadingImage}
                title="Attach photo or screenshot (JPEG, PNG)"
                aria-label="Attach photo or screenshot"
                className="p-2 text-slate-500 hover:text-[#8b0000] hover:bg-red-50 rounded-lg border border-slate-200 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
              >
                {isUploadingImage ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Paperclip className="w-4 h-4" />
                )}
              </button>
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Write a message to Customer Service..."
                disabled={isSending}
                className="flex-1 px-3 py-2 text-xs text-slate-800 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-[#8b0000] disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={
                  (!inputText.trim() && !pendingAttachment) || isSending || isUploadingImage
                }
                className="p-2 bg-[#8b0000] text-white rounded-lg hover:bg-red-900 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </>
        )}
      </div>

      {/* FULLSCREEN IMAGE LIGHTBOX */}
      {previewLightboxUrl && (
        <div
          onClick={() => setPreviewLightboxUrl(null)}
          className="fixed inset-0 z-[80] bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-3xl max-h-[90vh] flex flex-col items-center gap-3"
          >
            <button
              type="button"
              onClick={() => setPreviewLightboxUrl(null)}
              className="self-end p-2 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              aria-label="Close image preview"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={previewLightboxUrl}
              alt="Full view"
              className="max-w-full max-h-[80vh] rounded-xl shadow-2xl object-contain bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
};
