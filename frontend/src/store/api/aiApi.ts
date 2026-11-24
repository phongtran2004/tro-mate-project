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
  actionType: 'NAVIGATE' | 'OPEN_GPS' | 'LOGIN' | 'REGISTER' | 'DEPOSIT' | 'BOOK_APPOINTMENT' | 'CALL' | 'ZALO' | 'OPEN_MODAL';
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
} = aiApi;
