"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Bot, Sparkles, Send, ArrowRight, ShieldCheck, Crown, RotateCcw } from "lucide-react";
import { AI_INITIAL_MESSAGES, AI_KNOWLEDGE_BASE, AIChatMessage, matchRealListings } from "@/data/aiData";
import { useListings } from "@/context/ListingContext";
import { useAuth } from "@/context/AuthContext";
import { DepositModal } from "@/components/billing/DepositModal";
import { ContactLandlordModal } from "@/components/listing/ContactLandlordModal";
import { LandlordContact } from "@/types/listing";
import { formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { markListingClicked } from "@/lib/viewTracking";
import { useCopilotChatMutation } from "@/store/api/aiApi";

export default function TroMateAIPage() {
  const { listings } = useListings();
  const { openAuthModal } = useAuth();
  const [messages, setMessages] = useState<AIChatMessage[]>(AI_INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [sessionId, setSessionId] = useState<string>(`session-${Date.now()}`);
  const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);
  const [depositDefaultAmount, setDepositDefaultAmount] = useState<number>(500000);
  const [appointmentModal, setAppointmentModal] = useState<{
    isOpen: boolean;
    landlord: LandlordContact;
    listingTitle: string;
    listingId: string;
  }>({
    isOpen: false,
    landlord: {
      id: "",
      name: "",
      phoneNumber: "",
      isVerified: false,
    },
    listingTitle: "",
    listingId: "",
  });
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const messagesContainerRef = React.useRef<HTMLDivElement>(null);
  const isFirstMountRef = React.useRef<boolean>(true);

  const [copilotChat, { isLoading: isTyping }] = useCopilotChatMutation();

  const scrollToBottom = React.useCallback((instant = false) => {
    if (messagesContainerRef.current) {
      if (instant) {
        messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
      } else {
        messagesContainerRef.current.scrollTo({
          top: messagesContainerRef.current.scrollHeight,
          behavior: "smooth",
        });
      }
    }
  }, []);

  // Khi tải trang / khôi phục lịch sử: Nhảy ngay lập tức tới tin nhắn gần nhất, KHÔNG có hiệu ứng kéo trượt
  React.useEffect(() => {
    scrollToBottom(true);
    const raf = requestAnimationFrame(() => {
      scrollToBottom(true);
    });
    const timer = setTimeout(() => {
      scrollToBottom(true);
    }, 60);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [scrollToBottom]);

  // Khi gửi hoặc nhận tin nhắn mới trong lúc đang chat:
  React.useEffect(() => {
    if (isFirstMountRef.current) {
      scrollToBottom(true);
      isFirstMountRef.current = false;
    } else {
      scrollToBottom(false);
    }
  }, [messages, scrollToBottom]);

  // Khôi phục lịch sử chat từ localStorage
  React.useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("tro_mate_ai_chat_history");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setMessages(parsed);
          }
        }
      } catch (e) {
        console.debug("Failed to load chat history:", e);
      }
    }
  }, []);

  // Tự động lưu lịch sử đàm thoại mỗi khi có tin nhắn mới
  React.useEffect(() => {
    if (typeof window !== "undefined" && messages.length > 1) {
      try {
        localStorage.setItem("tro_mate_ai_chat_history", JSON.stringify(messages));
      } catch (e) {
        console.debug("Failed to persist chat history:", e);
      }
    }
  }, [messages]);

  const handleClearHistory = () => {
    setMessages(AI_INITIAL_MESSAGES);
    const newSessionId = `session-${Date.now()}`;
    setSessionId(newSessionId);
    if (typeof window !== "undefined") {
      localStorage.removeItem("tro_mate_ai_chat_history");
    }
  };

  React.useEffect(() => {
    if (typeof window !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserLocation({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
        },
        (err) => {
          console.debug("GPS permission denied or timeout:", err.message);
        },
        { enableHighAccuracy: false, timeout: 6000, maximumAge: 600000 }
      );
    }
  }, []);

  const handleSendMessage = async (textToSend?: string, customCoords?: { latitude: number; longitude: number }) => {
    const userText = textToSend || input.trim();
    if (!userText || isTyping) return;

    const userMessage: AIChatMessage = {
      id: `msg-${Date.now()}`,
      sender: "user",
      text: userText,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    if (!textToSend) setInput("");

    try {
      // Build lightweight conversation history
      const history = messages.slice(-4).map((m) => ({
        role: (m.sender === "user" ? "user" : "assistant") as "user" | "assistant",
        content: m.text,
        meta:
          m.suggestedListings && m.suggestedListings.length > 0
            ? { listingIds: m.suggestedListings }
            : m.suggestedListingItems && m.suggestedListingItems.length > 0
            ? { listingIds: m.suggestedListingItems.map((l: any) => l.id) }
            : undefined,
      }));

      const activeCoords = customCoords || userLocation;

      const res = await copilotChat({
        message: userText,
        sessionId,
        history,
        latitude: activeCoords?.latitude,
        longitude: activeCoords?.longitude,
      }).unwrap();

      const payload = (res as any)?.data?.data || (res as any)?.data || res;

      if (payload && (payload.message || payload.suggestedListings || payload.actions)) {
        if (payload.sessionId) setSessionId(payload.sessionId);

        const aiResponse: AIChatMessage = {
          id: `msg-${Date.now() + 1}`,
          sender: "ai",
          text: payload.message || "Dưới đây là các gợi ý phòng trọ phù hợp nhất cho bạn:",
          timestamp: new Date().toISOString(),
          suggestedListingItems: payload.suggestedListings || [],
          suggestedListings: payload.suggestedListings?.map((l: any) => l.id) || [],
          totalMatches: payload.totalMatches,
          viewAllUrl: payload.viewAllUrl,
          actions: payload.actions,
          quickReplies: payload.quickReplies || [
            "So sánh giá điện nước giữa các khu vực",
            "Kinh nghiệm thuê trọ an toàn tránh mất cọc",
            "Tìm phòng trọ gần trạm Metro / Bus",
          ],
        };

        setMessages((prev) => [...prev, aiResponse]);
        return;
      }
    } catch (err: any) {
      // Graceful offline fallback
      const lower = userText.toLowerCase();
      const matched = AI_KNOWLEDGE_BASE.find((item) =>
        item.keywords.some((kw) => lower.includes(kw))
      );

      const realSuggestions = matchRealListings(userText, listings, 3);
      const matchedListingIds = realSuggestions.map((l) => l.id);

      let replyText = "";
      if (matched) {
        replyText = matched.response;
      } else {
        replyText = `Trợ lý AI Trọ Mate đã phân tích yêu cầu "${userText}". Dưới đây là các gợi ý phòng trọ thực tế phù hợp nhất trên hệ thống:`;
      }

      const aiResponse: AIChatMessage = {
        id: `msg-${Date.now() + 1}`,
        sender: "ai",
        text: replyText,
        timestamp: new Date().toISOString(),
        suggestedListings: matchedListingIds,
        quickReplies: [
          "So sánh giá điện nước giữa các khu vực",
          "Kinh nghiệm thuê trọ an toàn tránh mất cọc",
          "Tìm phòng trọ gần trạm Metro / Bus",
        ],
      };

      setMessages((prev) => [...prev, aiResponse]);
    }
  };

  const renderMessageContent = (content: string) => {
    const lines = content.split('\n');
    return lines.map((line, lineIdx) => {
      const isH3 = line.startsWith('### ');
      const isH2 = line.startsWith('## ');
      const cleanLine = isH3 ? line.replace('### ', '') : isH2 ? line.replace('## ', '') : line;

      const parts: React.ReactNode[] = [];
      let lastIndex = 0;
      const tokenRegex = /(\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*)/g;
      let match: RegExpExecArray | null;

      while ((match = tokenRegex.exec(cleanLine)) !== null) {
        if (match.index > lastIndex) {
          parts.push(cleanLine.substring(lastIndex, match.index));
        }
        if (match[2] && match[3]) {
          const isExternal = match[3].startsWith('http');
          parts.push(
            <Link
              key={`link-${lineIdx}-${match.index}`}
              href={match[3]}
              target={isExternal ? '_blank' : undefined}
              rel={isExternal ? 'noopener noreferrer' : undefined}
              className="text-blue-600 hover:text-blue-800 underline font-semibold transition-colors"
            >
              {match[2]}
            </Link>
          );
        } else if (match[4]) {
          parts.push(
            <strong key={`bold-${lineIdx}-${match.index}`} className="font-semibold text-slate-900">
              {match[4]}
            </strong>
          );
        }
        lastIndex = tokenRegex.lastIndex;
      }

      if (lastIndex < cleanLine.length) {
        parts.push(cleanLine.substring(lastIndex));
      }

      if (isH3 || isH2) {
        return (
          <div key={lineIdx} className="font-bold text-slate-900 text-sm mt-1 mb-0.5 border-b border-slate-200/60 pb-0.5">
            {parts}
          </div>
        );
      }

      return (
        <div key={lineIdx} className="min-h-[1.25em]">
          {parts.length > 0 ? parts : <span>&nbsp;</span>}
        </div>
      );
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8">
      {/* Top Banner */}
      <div className="bg-[#b91c1c] rounded-xl p-6 sm:p-10 text-white shadow-xs flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-3 max-w-2xl">
          <span className="inline-flex items-center bg-red-900/70 text-amber-300 text-xs font-semibold px-3 py-0.5 rounded-full border border-amber-300/30">
            Trợ Lý AI Trọ Mate
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight">
            Tìm phòng trọ thông minh hơn cùng Trí Tuệ Nhân Tạo AI
          </h1>
          <p className="text-xs sm:text-sm text-red-100 leading-relaxed">
            Hỏi đáp mọi thắc mắc về giá cả thị trường, tư vấn thuê trọ an toàn, tính toán chi phí sinh hoạt hàng tháng và gợi ý phòng trọ sát trường học theo nhu cầu riêng của bạn.
          </p>
        </div>

        <div className="hidden md:flex shrink-0 items-center justify-center">
          <div className="w-40 h-40 sm:w-44 sm:h-44 rounded-2xl bg-white p-3.5 shadow-xl border border-white/30 flex items-center justify-center overflow-hidden">
            <div className="relative w-full h-full">
              <Image
                src="/logoAI.png"
                alt="Trợ lý AI Trọ Mate"
                fill
                sizes="176px"
                className="object-contain"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main AI Chat Interface & Features Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
        {/* Chat Conversation Console (2 Cols) */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col h-[650px] overflow-hidden">
          {/* Header */}
          <div className="p-4 border-b border-slate-200 bg-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-red-100 flex items-center justify-center text-[#e03c31]">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                  Trợ lý AI Trọ Mate
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                </h3>
                <p className="text-[11px] text-slate-500">Trí tuệ nhân tạo tư vấn phòng trọ trực tuyến 24/7</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClearHistory}
                className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-[#e03c31] bg-slate-100 hover:bg-red-50 border border-slate-200 hover:border-red-200 px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                title="Làm mới cuộc trò chuyện"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Đoạn chat mới</span>
              </button>
              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                Trực tuyến
              </span>
            </div>
          </div>

          {/* Messages */}
          <div ref={messagesContainerRef} className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-3.5 bg-slate-50/50 text-xs sm:text-sm">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl p-3.5 shadow-xs ${
                    msg.sender === "user"
                      ? "bg-[#e03c31] text-white rounded-br-none"
                      : "bg-white text-slate-800 border border-slate-200 rounded-bl-none"
                  }`}
                >
                  <div className="leading-relaxed text-xs sm:text-sm">
                    {renderMessageContent(msg.text)}
                  </div>
                </div>

                {/* Suggested listing cards from Real DB */}
                {msg.suggestedListingItems && msg.suggestedListingItems.length > 0 && (
                  <div className="mt-2.5 w-full space-y-2 max-w-xl">
                    {msg.suggestedListingItems.map((item) => (
                      <Link
                        key={item.id}
                        href={`/phong-tro/${item.id}`}
                        onClick={() => markListingClicked(item.id)}
                        className="flex items-center gap-3 bg-white p-3 rounded-lg border border-slate-200 hover:border-red-400 hover:shadow-xs transition-colors group"
                      >
                        <div className="w-14 h-14 rounded-md overflow-hidden relative bg-slate-100 shrink-0">
                          <Image
                            src={item.imageUrl || "/images/room-fallback.svg"}
                            alt={item.title}
                            fill
                            className="object-cover"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = "/images/room-fallback.svg";
                            }}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            {item.vipTier !== "NORMAL" && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 shrink-0">
                                <Crown className="w-2.5 h-2.5" /> VIP
                              </span>
                            )}
                            <h4 className="font-bold text-xs text-slate-900 group-hover:text-[#e03c31] truncate">
                              {item.title}
                            </h4>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {item.address} {item.area ? `· ${item.area}m²` : ""}
                          </p>
                          <span className="font-bold text-[#e03c31] text-xs mt-0.5 block">
                            {formatPrice(item.rentalPrice)}
                          </span>
                        </div>
                        <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#e03c31] shrink-0" />
                      </Link>
                    ))}

                  </div>
                )}

                {/* Action CTA Buttons */}
                {msg.actions && msg.actions.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2.5 w-full max-w-xl">
                    {msg.actions.map((act, actIdx) => {
                      const isPrimary = actIdx === 0;
                      const cleanLabel = act.label.replace(/^[^\p{L}\p{N}]+/u, '').trim();
                      const isDeposit = act.actionType === 'DEPOSIT' || cleanLabel.includes('Nạp tiền') || act.url === '#deposit';
                      const isLogin = act.actionType === 'LOGIN' || act.url === '#login';
                      const isRegister = act.actionType === 'REGISTER' || act.url === '#register';

                      const buttonClass = isPrimary
                        ? "inline-flex items-center text-xs font-medium bg-[#e03c31] hover:bg-[#b91c1c] text-white px-3.5 py-1.5 rounded-lg shadow-2xs transition-colors cursor-pointer"
                        : "inline-flex items-center text-xs font-medium text-slate-700 hover:text-[#e03c31] bg-white hover:bg-red-50/50 border border-slate-300 hover:border-red-300 px-3.5 py-1.5 rounded-lg shadow-2xs transition-colors cursor-pointer";

                      if (isDeposit) {
                        return (
                          <button
                            key={actIdx}
                            type="button"
                            onClick={() => {
                              if (act.metadata?.amount) {
                                setDepositDefaultAmount(Number(act.metadata.amount));
                              }
                              setIsDepositModalOpen(true);
                            }}
                            className={buttonClass}
                          >
                            <span>{cleanLabel}</span>
                          </button>
                        );
                      }

                      if (isLogin) {
                        return (
                          <button
                            key={actIdx}
                            type="button"
                            onClick={() => openAuthModal('LOGIN')}
                            className={buttonClass}
                          >
                            <span>{cleanLabel}</span>
                          </button>
                        );
                      }

                      if (isRegister) {
                        return (
                          <button
                            key={actIdx}
                            type="button"
                            onClick={() => openAuthModal('REGISTER')}
                            className={buttonClass}
                          >
                            <span>{cleanLabel}</span>
                          </button>
                        );
                      }

                      if (act.actionType === 'BOOK_APPOINTMENT') {
                        return (
                          <button
                            key={actIdx}
                            type="button"
                            onClick={() => {
                              if (act.metadata?.landlord) {
                                setAppointmentModal({
                                  isOpen: true,
                                  landlord: {
                                    id: act.metadata.landlord.id || '',
                                    name: act.metadata.landlord.name || act.metadata.landlord.fullName || 'Chủ trọ',
                                    phoneNumber: act.metadata.landlord.phoneNumber || '',
                                    avatar: act.metadata.landlord.avatar || act.metadata.landlord.avatarUrl || undefined,
                                    isVerified: true,
                                  },
                                  listingTitle: act.metadata.listingTitle || 'Phòng trọ',
                                  listingId: act.metadata.listingId || '',
                                });
                              }
                            }}
                            className={buttonClass}
                          >
                            <span>{cleanLabel}</span>
                          </button>
                        );
                      }

                      if (act.actionType === 'OPEN_GPS') {
                        return (
                          <button
                            key={actIdx}
                            type="button"
                            onClick={() => {
                              if (typeof window !== "undefined" && navigator.geolocation) {
                                navigator.geolocation.getCurrentPosition(
                                  (pos) => {
                                    const loc = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
                                    setUserLocation(loc);
                                    handleSendMessage("Tìm phòng trọ gần tôi nhất", loc);
                                  },
                                  () => {
                                    window.location.href = "/ban-do?nearMe=true";
                                  },
                                  { enableHighAccuracy: true, timeout: 8000 }
                                );
                              } else {
                                window.location.href = "/ban-do?nearMe=true";
                              }
                            }}
                            className={buttonClass}
                          >
                            <span>{cleanLabel}</span>
                          </button>
                        );
                      }

                      return (
                        <Link
                          key={actIdx}
                          href={act.url || "#"}
                          className={buttonClass}
                        >
                          <span>{cleanLabel}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}

                {/* Fallback suggested cards from listings context if suggestedListingItems empty */}
                {(!msg.suggestedListingItems || msg.suggestedListingItems.length === 0) &&
                  msg.suggestedListings &&
                  msg.suggestedListings.length > 0 && (
                    <div className="mt-2.5 w-full space-y-2 max-w-xl">
                      {msg.suggestedListings.map((id) => {
                        const item = listings.find((l) => l.id === id || l.slug === id);
                        if (!item) return null;
                        return (
                          <Link
                            key={item.id}
                            href={`/phong-tro/${item.slug}`}
                            className="flex items-center gap-3 bg-white p-3 rounded-lg border border-slate-200 hover:border-red-400 hover:shadow-xs transition-colors group"
                          >
                            <div className="w-14 h-14 rounded-md overflow-hidden relative bg-slate-100 shrink-0">
                              <Image
                                src={item.images[0] || "/images/room-fallback.svg"}
                                alt={item.title}
                                fill
                                className="object-cover"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src = "/images/room-fallback.svg";
                                }}
                              />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className="font-bold text-xs text-slate-900 group-hover:text-[#e03c31] truncate">
                                {item.title}
                              </h4>
                              <p className="text-[11px] text-slate-500 truncate mt-0.5">
                                {item.location.district}, {item.location.province} · {item.area}m²
                              </p>
                              <span className="font-bold text-[#e03c31] text-xs mt-0.5 block">
                                {formatPrice(item.price.monthly)}
                              </span>
                            </div>
                            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#e03c31] shrink-0" />
                          </Link>
                        );
                      })}
                    </div>
                  )}

                {/* Quick replies */}
                {msg.quickReplies && (
                  <div className="flex flex-wrap gap-1.5 mt-2.5">
                    {msg.quickReplies.map((qr, i) => (
                      <button
                        key={i}
                        onClick={() => handleSendMessage(qr)}
                        className="text-xs bg-white hover:bg-red-50 text-slate-700 hover:text-[#e03c31] border border-slate-200 hover:border-red-200 px-3 py-1 rounded-md transition-colors cursor-pointer"
                      >
                        💡 {qr}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {isTyping && (
              <div className="flex items-center gap-2 text-slate-500 text-xs bg-white p-2.5 rounded-lg border border-slate-200 max-w-[170px]">
                <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-spin" />
                <span>AI đang tìm kiếm phòng...</span>
              </div>
            )}
          </div>

          {/* Form */}
          <div className="p-3.5 bg-white border-t border-slate-200">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-end gap-2 bg-slate-50 p-2 rounded-lg border border-slate-300 focus-within:border-[#e03c31] focus-within:bg-white focus-within:ring-1 focus-within:ring-red-200 transition-colors"
            >
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                    if (textareaRef.current) {
                      textareaRef.current.style.height = "auto";
                    }
                  }
                }}
                placeholder="Nhập nhu cầu của bạn (Shift+Enter để xuống dòng)..."
                className="flex-1 bg-transparent px-2.5 py-1 text-xs sm:text-sm text-slate-900 outline-none placeholder:text-slate-400 resize-none max-h-28 leading-relaxed overflow-y-auto"
              />
              <Button
                type="submit"
                size="sm"
                variant="primary"
                disabled={!input.trim() || isTyping}
                className="bg-[#e03c31] shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </Button>
            </form>
          </div>
        </div>

        {/* Informative Side Cards (1 Col) */}
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#e03c31]" />
              Bạn có thể hỏi Trợ lý AI:
            </h3>
            <ul className="space-y-2 text-xs text-slate-600">
              <li
                onClick={() => handleSendMessage("Tìm phòng khép kín Quận Gò Vấp dưới 3.5 triệu")}
                className="p-2.5 rounded-lg bg-slate-50 hover:bg-red-50 hover:text-[#e03c31] cursor-pointer transition-colors border border-slate-100"
              >
                🔎 &quot;Tìm phòng khép kín Quận Gò Vấp dưới 3.5 triệu&quot;
              </li>
              <li
                onClick={() => handleSendMessage("Kinh nghiệm đặt cọc phòng trọ tránh bị mất tiền")}
                className="p-2.5 rounded-lg bg-slate-50 hover:bg-red-50 hover:text-[#e03c31] cursor-pointer transition-colors border border-slate-100"
              >
                🛡 &quot;Kinh nghiệm đặt cọc phòng trọ tránh bị mất tiền&quot;
              </li>
              <li
                onClick={() => handleSendMessage("Tìm Studio full nội thất có ban công")}
                className="p-2.5 rounded-lg bg-slate-50 hover:bg-red-50 hover:text-[#e03c31] cursor-pointer transition-colors border border-slate-100"
              >
                🛋 &quot;Tìm Studio full nội thất có ban công&quot;
              </li>
              <li
                onClick={() => handleSendMessage("Quy định giá điện nước phòng trọ theo nhà nước")}
                className="p-2.5 rounded-lg bg-slate-50 hover:bg-red-50 hover:text-[#e03c31] cursor-pointer transition-colors border border-slate-100"
              >
                ⚡ &quot;Quy định giá điện nước phòng trọ theo nhà nước&quot;
              </li>
            </ul>
          </div>

          <div className="bg-gradient-to-br from-red-50 to-amber-50 p-5 rounded-xl border border-red-200/60 shadow-xs space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-red-900">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Cam kết từ Trọ Mate AI
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Tất cả các phòng được AI gợi ý đều là **tin đăng thực tế 100%** từ các chủ trọ đã được kiểm duyệt thông tin số điện thoại trên hệ thống Trọ Mate.
            </p>
          </div>
        </div>
      </div>

      {/* Global Deposit Modal for AI Copilot */}
      <DepositModal
        isOpen={isDepositModalOpen}
        onClose={() => setIsDepositModalOpen(false)}
        defaultAmount={depositDefaultAmount}
      />

      {/* Contact & Appointment Modal for AI Copilot */}
      {appointmentModal.isOpen && (
        <ContactLandlordModal
          isOpen={appointmentModal.isOpen}
          onClose={() => setAppointmentModal((prev) => ({ ...prev, isOpen: false }))}
          landlord={appointmentModal.landlord}
          listingTitle={appointmentModal.listingTitle}
          listingId={appointmentModal.listingId}
          initialTab="APPOINTMENT"
        />
      )}
    </div>
  );
}
