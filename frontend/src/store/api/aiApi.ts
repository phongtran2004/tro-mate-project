import { baseApi } from './baseApi';

export interface GenerateListingContentRequest {
  address: string;
  area?: number;
  price?: string | number;
  roomType?: string;
  amenities?: string[];
  style?: 'professional' | 'youthful' | 'concise';
}

export interface GenerateListingContentResponse {
  title: string;
  description: string;
  style: string;
  provider: string;
}

export interface CopilotChatRequest {
  message: string;
  sessionId?: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
}

export interface SuggestedListingItem {
  id: string;
  title: string;
  rentalPrice: number;
  area?: number;
  address: string;
  imageUrl?: string | null;
  vipTier: string;
}

export interface CopilotChatResponse {
  message: string;
  suggestedListings?: SuggestedListingItem[];
  quickReplies?: string[];
  sessionId?: string;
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
