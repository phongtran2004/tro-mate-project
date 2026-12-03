import type { AgentTraceStep } from '@/components/ai/AgentTrace';
import { baseApi } from './baseApi';

export interface GenerateListingContentRequest {
  address: string;
  area?: number;
  price?: string | number;
  roomType?: string;
  amenities?: string[];
  style?: 'professional' | 'youthful' | 'all';
}

export interface GenerateListingContentResponse {
  title: string;
  description: string;
  style: string;
  provider: string;
  variations?: {
    professional: { title: string; description: string };
    youthful: { title: string; description: string };
  };
}

export interface ChatActionItem {
  label: string;
  actionType:
    | 'NAVIGATE' | 'OPEN_GPS' | 'LOGIN' | 'REGISTER' | 'DEPOSIT' | 'BOOK_APPOINTMENT' | 'CALL' | 'ZALO' | 'OPEN_MODAL'
    // Việc trợ lý đã soạn sẵn, chỉ thực hiện khi người dùng bấm xác nhận
    | 'CONFIRM_APPOINTMENT' | 'CANCEL_APPOINTMENT';
  url?: string;
  icon?: string;
  metadata?: Record<string, any>;
}

export interface CopilotChatRequest {
  message: string;
  sessionId?: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  latitude?: number;
  longitude?: number;
}

export interface SuggestedListingItem {
  id: string;
  title: string;
  rentalPrice: number;
  area?: number;
  address: string;
  imageUrl?: string | null;
  vipTier: string;
  isVerified?: boolean;
  distanceKm?: number;
  matchNote?: string;
  distanceFromUserKm?: number;
  warnings?: string[];
  /** So với mặt bằng giá/m² của các phòng tương tự (ngưỡng ±10%). */
  marketVerdict?: 'CHEAP' | 'FAIR' | 'PRICEY';
  /** Chênh lệch so với mặt bằng, theo phần trăm (âm là rẻ hơn). */
  marketDeltaPct?: number;
  /** Câu giải thích đầy đủ (nhóm so sánh, giá/m², số tin). */
  marketNote?: string;
}

export interface CopilotChatResponse {
  message: string;
  suggestedListings?: SuggestedListingItem[];
  totalMatches?: number;
  viewAllUrl?: string;
  actions?: ChatActionItem[];
  quickReplies?: string[];
  sessionId?: string;
  appliedFilters?: string[];
  matchLevel?: 'EXACT' | 'PARTIAL' | 'NONE';
  understoodBy?: 'LLM' | 'RULES';
  confidence?: { score: number; label: 'Cao' | 'Trung bình' | 'Thấp'; reason: string };
  /** Các bước trợ lý tự gọi công cụ cho yêu cầu nhiều bước. */
  agentTrace?: AgentTraceStep[];
}

export interface ListingAnswer {
  answer: string;
  /** Nguồn của câu trả lời: dữ liệu của tin, trích mô tả, tin không nêu, hoặc cảnh báo an toàn. */
  basis: 'LISTING_DATA' | 'DESCRIPTION' | 'NOT_STATED' | 'SAFETY' | 'LANDLORD_ANSWER';
  topics: string[];
  suggestContact: boolean;
  /** Câu hỏi đã được chuyển cho chủ trọ vì tin chưa có thông tin. */
  forwarded?: boolean;
  /** Người hỏi sẽ được báo khi chủ trọ trả lời (đã đăng nhập). */
  willNotify?: boolean;
}

/** Câu trả lời chủ trọ đã cung cấp cho một tin, hiển thị công khai. */
export interface PublicListingAnswer {
  topic: string;
  label: string;
  question?: string;
  answer: string;
  answeredAt: string;
}

/** Nhóm câu hỏi của khách đang chờ chủ trọ trả lời. */
export interface OpenQuestionGroup {
  listingId: string;
  listingTitle: string;
  propertyName: string | null;
  topic: string;
  topicLabel: string;
  count: number;
  samples: string[];
  latestAt: string;
  questionId?: string;
}

export interface AmenitySuggestion {
  name: string;
  sources: Array<'DESCRIPTION' | 'PHOTO'>;
  /** Căn cứ của gợi ý: cụm từ trong mô tả hoặc điều nhìn thấy trong ảnh. */
  evidence: string;
}

export const aiApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getAiStatus: builder.query<{ success: boolean; data: { activeProvider: string; available: boolean } }, void>({
      query: () => '/ai/status',
    }),

    generateListingContent: builder.mutation<
      { success: boolean; data: GenerateListingContentResponse },
      GenerateListingContentRequest
    >({
      query: (body) => ({
        url: '/ai/generate-listing-content',
        method: 'POST',
        body,
      }),
    }),

    /** Gợi ý tiện ích còn thiếu từ mô tả và ảnh của tin đang soạn (cần đăng nhập). */
    suggestAmenities: builder.mutation<
      { success: boolean; data: { suggestions: AmenitySuggestion[]; photoScan: 'NOT_REQUESTED' | 'DONE' | 'UNAVAILABLE' } },
      { title?: string; description?: string; imageUrls?: string[]; selected?: string[] }
    >({
      query: (body) => ({
        url: '/ai/suggest-amenities',
        method: 'POST',
        body,
      }),
    }),

    /** Hỏi nhanh về một tin đăng; máy chủ chỉ trả lời bằng thông tin có trong tin. */
    askListing: builder.mutation<{ success: boolean; data: ListingAnswer }, { listingId: string; question: string }>({
      query: ({ listingId, question }) => ({
        url: `/ai/listings/${listingId}/ask`,
        method: 'POST',
        body: { question },
      }),
    }),

    /** Các câu trả lời chủ trọ đã cung cấp cho tin này. */
    getListingAnswers: builder.query<PublicListingAnswer[], string>({
      query: (listingId) => `/ai/listings/${listingId}/answers`,
      transformResponse: (response: any) => response?.data ?? response ?? [],
      providesTags: (_result, _error, listingId) => [{ type: 'ListingQuestion', id: listingId }],
    }),

    /** Câu hỏi của khách đang chờ tôi (chủ trọ) trả lời. */
    getMyListingQuestions: builder.query<OpenQuestionGroup[], void>({
      query: () => '/ai/listing-questions/mine',
      transformResponse: (response: any) => response?.data ?? response ?? [],
      providesTags: [{ type: 'ListingQuestion', id: 'MINE' }],
    }),

    answerListingQuestion: builder.mutation<
      { answered: number; notified: number },
      { listingId: string; topic: string; answer: string; applyToProperty?: boolean; questionId?: string }
    >({
      query: (body) => ({ url: '/ai/listing-questions/answer', method: 'POST', body }),
      transformResponse: (response: any) => response?.data ?? response,
      invalidatesTags: (_result, _error, { listingId }) => [
        { type: 'ListingQuestion', id: 'MINE' },
        { type: 'ListingQuestion', id: listingId },
      ],
    }),

    dismissListingQuestion: builder.mutation<{ dismissed: number }, { listingId: string; topic: string; questionId?: string }>({
      query: (body) => ({ url: '/ai/listing-questions/dismiss', method: 'POST', body }),
      transformResponse: (response: any) => response?.data ?? response,
      invalidatesTags: [{ type: 'ListingQuestion', id: 'MINE' }],
    }),

    copilotChat: builder.mutation<
      { success: boolean; data: CopilotChatResponse },
      CopilotChatRequest
    >({
      query: (body) => ({
        url: '/ai/copilot/chat',
        method: 'POST',
        body,
      }),
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetAiStatusQuery,
  useGenerateListingContentMutation,
  useCopilotChatMutation,
  useSuggestAmenitiesMutation,
  useAskListingMutation,
  useGetListingAnswersQuery,
  useGetMyListingQuestionsQuery,
  useAnswerListingQuestionMutation,
  useDismissListingQuestionMutation,
} = aiApi;
