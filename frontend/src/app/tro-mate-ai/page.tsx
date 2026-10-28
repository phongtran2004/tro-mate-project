"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Bot, Sparkles, Send, ArrowRight } from "lucide-react";
import { AI_INITIAL_MESSAGES, AI_KNOWLEDGE_BASE, AIChatMessage, matchRealListings } from "@/data/aiData";
import { useListings } from "@/context/ListingContext";
import { formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { markListingClicked } from "@/lib/viewTracking";

export default function TroMateAIPage() {
  const { listings } = useListings();
  const [messages, setMessages] = useState<AIChatMessage[]>(AI_INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  const handleSendMessage = (textToSend?: string) => {
    const userText = textToSend || input.trim();
    if (!userText) return;

    const userMessage: AIChatMessage = {
      id: `msg-${Date.now()}`,
      sender: "user",
      text: userText,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    if (!textToSend) setInput("");
    setIsTyping(true);

    setTimeout(() => {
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
      setIsTyping(false);
    }, 700);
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
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col h-[600px] overflow-hidden">
          {/* Header */}
          <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shadow-xs overflow-hidden p-0.5 shrink-0">
                <Image
                  src="/logoAI.png"
                  alt="Trợ Lý AI Trọ Mate"
                  width={32}
                  height={32}
                  className="object-contain"
                />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900">Trợ Lý AI Trọ Mate</h3>
                <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" /> Sẵn sàng hỗ trợ
                </span>
              </div>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-3.5 bg-slate-50/50 text-xs sm:text-sm">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl p-3.5 shadow-xs ${msg.sender === "user"
                    ? "bg-[#e03c31] text-white rounded-br-none"
                    : "bg-white text-slate-800 border border-slate-200 rounded-bl-none"
                    }`}
                >
                  <p className="leading-relaxed whitespace-pre-line">{msg.text}</p>
                </div>

                {/* Suggested listing cards */}
                {msg.suggestedListings && msg.suggestedListings.length > 0 && (
                  <div className="mt-2.5 w-full space-y-2 max-w-xl">
                    {msg.suggestedListings.map((id) => {
                      const item = listings.find((l) => l.id === id || l.slug === id);
                      if (!item) return null;
                      return (
                        <Link
                          key={item.id}
                          href={`/phong-tro/${item.slug}`}
                          onClick={() => markListingClicked(item.id)}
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
              <div className="flex items-center gap-2 text-slate-500 text-xs bg-white p-2.5 rounded-lg border border-slate-200 max-w-[140px]">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>AI đang phân tích...</span>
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
              className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-lg border border-slate-300 focus-within:border-[#e03c31] focus-within:bg-white focus-within:ring-1 focus-within:ring-red-200 transition-colors"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Nhập nhu cầu của bạn (VD: Tìm phòng trọ quận Tân Phú dưới 3 triệu có gác...)"
                className="flex-1 bg-transparent px-2.5 py-1 text-xs sm:text-sm text-slate-900 outline-none placeholder:text-slate-400"
              />
              <Button
                type="submit"
                disabled={!input.trim()}
                variant="primary"
                size="sm"
                className="bg-[#e03c31] hover:bg-[#c82b21] rounded-lg font-bold px-3.5 shrink-0"
              >
                <Send className="w-3.5 h-3.5 mr-1" /> Gửi
              </Button>
            </form>
          </div>
        </div>

        {/* Right Side: AI Toolkits & Guides */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
            <h3 className="font-bold text-sm sm:text-base text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>Chủ đề AI hỗ trợ phổ biến</span>
            </h3>

            <div className="space-y-2">
              <button
                onClick={() => handleSendMessage("Tìm phòng gần ĐH Công Nghiệp TP.HCM dưới 2 triệu")}
                className="w-full text-left p-3 rounded-lg border border-slate-200 hover:border-red-300 hover:bg-red-50/40 transition-colors text-xs space-y-1 block cursor-pointer"
              >
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  🎓 Gần trường ĐH Công Nghiệp IUH
                </span>
                <p className="text-[11px] text-slate-500">Gợi ý KTX, Sleepbox & phòng trọ sinh viên bán kính 1km</p>
              </button>

              <button
                onClick={() => handleSendMessage("Tìm Studio Quận 1 có ban công full nội thất")}
                className="w-full text-left p-3 rounded-lg border border-slate-200 hover:border-red-300 hover:bg-red-50/40 transition-colors text-xs space-y-1 block cursor-pointer"
              >
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  🏢 Căn hộ Studio Quận 1
                </span>
                <p className="text-[11px] text-slate-500">Phòng ban công thoáng mát view đẹp cho người đi làm</p>
              </button>

              <button
                onClick={() => handleSendMessage("Kinh nghiệm thuê trọ an toàn tránh bị mất cọc")}
                className="w-full text-left p-3 rounded-lg border border-slate-200 hover:border-red-300 hover:bg-red-50/40 transition-colors text-xs space-y-1 block cursor-pointer"
              >
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  📑 5 Lưu ý vàng khi Thuê trọ & Đặt cọc
                </span>
                <p className="text-[11px] text-slate-500">Tránh các bẫy phụ phí điện nước & điều khoản vô lý</p>
              </button>
            </div>
          </div>

          <div className="p-4 bg-amber-50/80 rounded-xl border border-amber-200 text-xs space-y-2">
            <h4 className="font-bold text-xs sm:text-sm text-amber-900">Dành cho Chủ nhà trọ</h4>
            <p className="text-[11px] text-amber-800 leading-relaxed">
              Bạn có thể sử dụng công nghệ AI để tự động tạo nội dung tin đăng cuốn hút khi bấm nút <strong>"Tạo với AI"</strong> tại trang Đăng tin!
            </p>
            <Link
              href="/dang-tin"
              className="inline-flex items-center gap-1 font-bold text-[#e03c31] hover:underline text-xs pt-1"
            >
              Thử viết bài với AI ngay →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

