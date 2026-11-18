"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { X, Send, Sparkles, ArrowUpRight, Smile, RotateCcw } from "lucide-react";
import { usePathname } from "next/navigation";
import { AI_INITIAL_MESSAGES, AI_KNOWLEDGE_BASE, AIChatMessage, matchRealListings } from "@/data/aiData";
import { useListings } from "@/context/ListingContext";
import { useAuth } from "@/context/AuthContext";
import { DepositModal } from "@/components/billing/DepositModal";
import { ContactLandlordModal } from "@/components/listing/ContactLandlordModal";
import { LandlordContact } from "@/types/listing";
import { formatPrice } from "@/lib/utils";
import { markListingClicked } from "@/lib/viewTracking";
import { useCopilotChatMutation } from "@/store/api/aiApi";

export function AIChatPopup() {
  const pathname = usePathname();
  const { listings } = useListings();
  const { openAuthModal } = useAuth();

  const [isOpen, setIsOpen] = useState(false);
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
  const [messages, setMessages] = useState<AIChatMessage[]>(AI_INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [sessionId, setSessionId] = useState<string>(`session-${Date.now()}`);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const isFirstMountRef = useRef<boolean>(true);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [copilotChat, { isLoading: isTyping }] = useCopilotChatMutation();

  // Khôi phục lịch sử chat từ localStorage khi mở ứng dụng
  useEffect(() => {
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
        console.debug("Failed to restore chat history:", e);
      }
    }
  }, []);

  // Tự động lưu lịch sử đàm thoại mỗi khi có tin nhắn mới
  useEffect(() => {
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

  useEffect(() => {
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

  const scrollToBottom = useCallback((instant = false) => {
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

  // Khi BẬT khung chat: Nhảy tức thì (instant) tới tin nhắn gần nhất, KHÔNG có hiệu ứng trượt kéo
  useEffect(() => {
    if (isOpen) {
      scrollToBottom(true);
      const raf = requestAnimationFrame(() => {
        scrollToBottom(true);
      });
      const timer = setTimeout(() => {
        scrollToBottom(true);
      }, 50);
      return () => {
        cancelAnimationFrame(raf);
        clearTimeout(timer);
      };
    }
  }, [isOpen, scrollToBottom]);

  // Khi có tin nhắn mới trong lúc đang chat
  useEffect(() => {
    if (isOpen) {
      if (isFirstMountRef.current) {
        scrollToBottom(true);
        isFirstMountRef.current = false;
      } else {
        scrollToBottom(false);
      }
    }
  }, [messages, isOpen, scrollToBottom]);

  // Ẩn popup chatbot trôi nổi khi đang ở trang bản đồ (/ban-do) hoặc trang Admin (/admin)
  if (pathname === "/ban-do" || pathname?.startsWith("/admin")) {
    return null;
  }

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
            "Xem thêm phòng khu vực lân cận",
            "Giá trên đã bao gồm tiền dịch vụ chưa?",
            "Hướng dẫn cách đặt lịch xem phòng",
          ],
        };

        setMessages((prev) => [...prev, aiResponse]);
        return;
      }
    } catch {
      // Fallback cục bộ nếu mất mạng hoặc backend bận
      const lower = userText.toLowerCase();
      const matched = AI_KNOWLEDGE_BASE.find((item) =>
        item.keywords.some((kw) => lower.includes(kw))
      );

      const realSuggestions = matchRealListings(userText, listings, 3);
      const matchedListingIds = realSuggestions.map((l) => l.id);

      let replyText = "";
      if (matched) {
        replyText = matched.response;
      } else if (lower.includes("gần") || lower.includes("km") || lower.includes("khoảng cách") || lower.includes("bao xa")) {
        replyText = `📍 Để tìm phòng gần vị trí hiện tại với khoảng cách chính xác theo km, bạn hãy sử dụng tính năng **Bản đồ số định vị GPS** tại trang /ban-do (bấm nút 'Vị trí của tôi') hoặc cho mình biết tên Quận/Huyện/Trường ĐH cụ thể nhé!`;
      } else {
        replyText = `Xin chào bạn! Mình là Trợ lý AI Trọ Mate 🤖. Bạn có thể cho mình biết khu vực muốn thuê phòng, tầm giá khoảng bao nhiêu hoặc cần hỗ trợ tính năng nào trên hệ thống (đăng tin, nạp tiền, đặt lịch hẹn, xem bản đồ) nhé!`;
      }

      const aiResponse: AIChatMessage = {
        id: `msg-${Date.now() + 1}`,
        sender: "ai",
        text: replyText,
        timestamp: new Date().toISOString(),
        suggestedListings: matchedListingIds,
        quickReplies: [
          "Mở Bản đồ số tìm phòng quanh tôi",
          "Tìm phòng trọ sinh viên giá rẻ có gác",
          "Kinh nghiệm thuê phòng tránh mất cọc",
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
              onClick={() => {
                if (!isExternal) setIsOpen(false);
              }}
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
          <div key={lineIdx} className="font-bold text-slate-900 text-xs sm:text-sm mt-1 mb-1 border-b border-slate-200/60 pb-0.5">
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
    <div className="fixed bottom-5 right-5 z-40">
      {/* Floating Trigger Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="group relative flex items-center justify-center w-14 h-14 sm:w-15 sm:h-15 rounded-full bg-white shadow-xl hover:shadow-2xl border border-slate-200/80 transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer p-1"
          title="Trợ lý AI Trọ Mate"
          aria-label="Trợ lý AI Trọ Mate"
        >
          <div className="relative w-full h-full rounded-full overflow-hidden flex items-center justify-center bg-white">
            <Image
              src="/logoAI.png"
              alt="Trợ lý AI Trọ Mate"
              fill
              sizes="60px"
              className="object-contain p-0.5 transition-transform duration-200 group-hover:scale-105"
            />
          </div>
          {/* Green Online status badge */}
          <span className="absolute top-0 right-0 -mt-0.5 -mr-0.5 flex h-4 w-4 z-20">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-4 w-4 bg-emerald-500 border-2 border-white shadow-xs" />
          </span>
        </button>
      )}

      {/* Chat Window popup */}
      {isOpen && (
        <div className="w-[350px] sm:w-[390px] h-[550px] max-h-[85vh] bg-white rounded-xl shadow-xl border border-slate-200 flex flex-col overflow-hidden animate-in fade-in duration-150">
          {/* Header */}
          <div className="bg-[#b91c1c] text-white p-3.5 flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center overflow-hidden p-0.5 shadow-xs border border-white/40 shrink-0">
                <Image
                  src="/logoAI.png"
                  alt="Trợ lý AI Trọ Mate"
                  width={28}
                  height={28}
                  className="object-contain"
                />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h4 className="font-bold text-xs sm:text-sm">Trợ lý AI Trọ Mate</h4>
                  <span className="bg-emerald-500 text-[10px] text-white px-1.5 py-0.2 rounded font-semibold">
                    Online
                  </span>
                </div>
                <p className="text-[11px] text-red-100">Gợi ý phòng thông minh 24/7</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleClearHistory}
                className="text-white/80 hover:text-white p-1 rounded-md hover:bg-white/10 transition-colors cursor-pointer"
                title="Đoạn chat mới"
                aria-label="Đoạn chat mới"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-white/80 hover:text-white p-1 rounded-md hover:bg-white/10 transition-colors cursor-pointer"
                title="Đóng"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages body */}
          <div ref={messagesContainerRef} className="flex-1 p-3.5 overflow-y-auto space-y-3.5 bg-slate-50/70 text-xs">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl p-3 shadow-xs ${
                    msg.sender === "user"
                      ? "bg-[#e03c31] text-white rounded-br-none"
                      : "bg-white text-slate-800 border border-slate-200 rounded-bl-none"
                  }`}
                >
                  <div className="leading-relaxed text-xs">
                    {renderMessageContent(msg.text)}
                  </div>
                </div>

                {/* Real Suggested Listings from Backend */}
                {msg.suggestedListingItems && msg.suggestedListingItems.length > 0 && (
                  <div className="mt-2 w-full space-y-1.5">
                    {msg.suggestedListingItems.map((item) => (
                      <Link
                        key={item.id}
                        href={`/phong-tro/${item.id}`}
                        onClick={() => {
                          markListingClicked(item.id);
                          setIsOpen(false);
                        }}
                        className="flex items-center gap-2.5 bg-white p-2 rounded-lg border border-slate-200 hover:border-red-400 hover:shadow-xs transition-colors group"
                      >
                        <div className="w-12 h-12 relative rounded-md overflow-hidden shrink-0 bg-slate-100">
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
                          <p className="font-bold text-xs text-slate-900 line-clamp-1 group-hover:text-[#e03c31]">
                            {item.title}
                          </p>
                          <p className="text-[10px] text-slate-500 truncate">{item.address}</p>
                          <div className="flex items-center justify-between mt-0.5">
                            <span className="font-bold text-[#e03c31] text-xs">
                              {formatPrice(item.rentalPrice)}
                            </span>
                            <span className="text-[10px] text-blue-600 flex items-center font-medium">
                              Xem chi tiết <ArrowUpRight className="w-3 h-3 ml-0.5" />
                            </span>
                          </div>
                        </div>
                      </Link>
                    ))}

                  </div>
                )}

                {/* Action CTA Buttons (Ví tiền, Đăng tin, Lịch hẹn, Bản đồ số) */}
                {msg.actions && msg.actions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2 w-full">
                    {msg.actions.map((act, actIdx) => {
                      const isPrimary = actIdx === 0;
                      const cleanLabel = act.label.replace(/^[^\p{L}\p{N}]+/u, '').trim();
                      const isDeposit = act.actionType === 'DEPOSIT' || cleanLabel.includes('Nạp tiền') || act.url === '#deposit';
                      const isLogin = act.actionType === 'LOGIN' || act.url === '#login';
                      const isRegister = act.actionType === 'REGISTER' || act.url === '#register';

                      const buttonClass = isPrimary
                        ? "inline-flex items-center text-xs font-medium bg-[#e03c31] hover:bg-[#b91c1c] text-white px-3 py-1.5 rounded-lg shadow-2xs transition-colors cursor-pointer"
                        : "inline-flex items-center text-xs font-medium text-slate-700 hover:text-[#e03c31] bg-white hover:bg-red-50/50 border border-slate-300 hover:border-red-300 px-3 py-1.5 rounded-lg shadow-2xs transition-colors cursor-pointer";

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
                          onClick={() => setIsOpen(false)}
                          className={buttonClass}
                        >
                          <span>{cleanLabel}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}

                {/* Fallback Listings if only IDs available */}
                {(!msg.suggestedListingItems || msg.suggestedListingItems.length === 0) &&
                  msg.suggestedListings &&
                  msg.suggestedListings.length > 0 && (
                    <div className="mt-2 w-full space-y-1.5">
                      {msg.suggestedListings.map((listingId) => {
                        const listing = listings.find((l) => l.id === listingId || l.slug === listingId);
                        if (!listing) return null;
                        return (
                          <Link
                            key={listing.id}
                            href={`/phong-tro/${listing.slug}`}
                            onClick={() => {
                              markListingClicked(listing.id);
                              setIsOpen(false);
                            }}
                            className="flex items-center gap-2.5 bg-white p-2 rounded-lg border border-slate-200 hover:border-red-400 hover:shadow-xs transition-colors group"
                          >
                            <div className="w-12 h-12 relative rounded-md overflow-hidden shrink-0 bg-slate-100">
                              <Image
                                src={listing.images[0] || "/images/room-fallback.svg"}
                                alt={listing.title}
                                fill
                                className="object-cover"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src = "/images/room-fallback.svg";
                                }}
                              />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-bold text-xs text-slate-900 line-clamp-1 group-hover:text-[#e03c31]">
                                {listing.title}
                              </p>
                              <p className="text-[10px] text-slate-500 truncate">
                                {listing.location.district}, {listing.location.province}
                              </p>
                              <div className="flex items-center justify-between mt-0.5">
                                <span className="font-bold text-[#e03c31] text-xs">
                                  {formatPrice(listing.price.monthly)}
                                </span>
                                <span className="text-[10px] text-blue-600 flex items-center font-medium">
                                  Xem chi tiết <ArrowUpRight className="w-3 h-3 ml-0.5" />
                                </span>
                              </div>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}

                {/* Quick replies */}
                {msg.quickReplies && msg.quickReplies.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1.5 max-w-[95%]">
                    {msg.quickReplies.map((reply, i) => (
                      <button
                        key={i}
                        onClick={() => handleSendMessage(reply)}
                        className="text-[11px] bg-white hover:bg-red-50 text-slate-700 hover:text-[#e03c31] border border-slate-200 hover:border-red-200 px-2.5 py-1 rounded-md transition-colors text-left cursor-pointer"
                      >
                        💡 {reply}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {isTyping && (
              <div className="flex items-center gap-1.5 text-slate-500 text-xs bg-white p-2 rounded-lg rounded-bl-none border border-slate-200 max-w-[140px]">
                <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-spin" />
                <span>AI đang tìm phòng...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input form */}
          <div className="p-2.5 bg-white border-t border-slate-200">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-end gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-300 focus-within:border-[#e03c31] focus-within:bg-white focus-within:ring-1 focus-within:ring-red-200 transition-colors"
            >
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 96)}px`;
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
                placeholder="Nhập câu hỏi (Shift+Enter để xuống dòng)..."
                className="flex-1 bg-transparent text-xs text-slate-900 outline-none placeholder:text-slate-400 py-1 resize-none max-h-24 leading-relaxed overflow-y-auto"
              />
              <div className="flex items-center gap-1 text-slate-400 pb-0.5">
                <button
                  type="submit"
                  disabled={!input.trim() || isTyping}
                  className="w-7 h-7 bg-[#e03c31] hover:bg-[#c82b21] disabled:opacity-40 text-white rounded-md flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
