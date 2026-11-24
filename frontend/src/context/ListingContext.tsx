"use client";

import React, { createContext, useContext, useState, useEffect, useMemo } from "react";
import { ListingStatus, RoomListing, VIPTier } from "@/types/listing";
import { usePathname } from "next/navigation";
import { useSearchListingsQuery } from "@/store/api/listingApi";
import { routeNeedsGlobalListings } from "@/lib/listingPreload";

interface ListingContextType {
  /** All listings (API data merged with user-created local ones) */
  listings: RoomListing[];
  /** Listings created by the current user (local only) */
  userListings: RoomListing[];
  /** Loading state from API */
  isLoading: boolean;
  /** Error state from API */
  error: string | undefined;
  addListing: (listing: Omit<RoomListing, "id" | "slug" | "createdAt" | "updatedAt" | "performance">) => RoomListing;
  updateListing: (id: string, partial: Partial<RoomListing>) => void;
  deleteListing: (id: string) => void;
  toggleListingStatus: (id: string, newStatus: ListingStatus) => void;
  pushListing: (id: string) => boolean;
  upgradeVIPTier: (id: string, tier: VIPTier) => boolean;
  getListingBySlug: (slug: string) => RoomListing | undefined;
}

const ListingContext = createContext<ListingContextType | undefined>(undefined);

export function ListingProvider({ children }: { children: React.ReactNode }) {
  // Danh sách tin toàn cục (trang chủ, bản đồ, tin liên quan, gợi ý của trợ lý AI) là một phản hồi
  // lớn, nên chỉ tải trên những trang dùng tới nó. Dữ liệu đã tải được giữ trong bộ nhớ đệm, nên
  // chuyển qua lại giữa các trang không tải lại trong vòng 5 phút.
  const pathname = usePathname();
  const { data: apiData, isLoading, error: apiError } = useSearchListingsQuery(
    { limit: 3000 },
    {
      skip: !routeNeedsGlobalListings(pathname),
      refetchOnMountOrArgChange: 300, // refetch every 5 minutes
    },
  );

  // Purge legacy storage on mount
  useEffect(() => {
    localStorage.removeItem("tromate_custom_listings");
  }, []);

  // 100% pure Database listings via RTK Query
  const listings = useMemo(() => {
    return apiData?.items || [];
  }, [apiData]);

  const [customListings, setCustomListings] = useState<RoomListing[]>([]);

  const addListing = (data: Omit<RoomListing, "id" | "slug" | "createdAt" | "updatedAt" | "performance">): RoomListing => {
    const newId = `tro-${Date.now()}`;
    const slug = `${data.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 50)}-${newId}`;
    const newListing: RoomListing = {
      ...data,
      id: newId,
      slug,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      performance: {
        views: 0,
        leadsCount: 0,
        savedCount: 0,
        rankPosition: 1,
        rankTotal: listings.length + 1,
      },
    };

    setCustomListings((prev) => [newListing, ...prev]);
    return newListing;
  };

  const updateListing = (id: string, partial: Partial<RoomListing>) => {
    setCustomListings((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, ...partial, updatedAt: new Date().toISOString() } : item
      )
    );
  };

  const deleteListing = (id: string) => {
    setCustomListings((prev) => prev.filter((item) => item.id !== id));
  };

  const toggleListingStatus = (id: string, newStatus: ListingStatus) => {
    setCustomListings((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, status: newStatus, updatedAt: new Date().toISOString() } : item
      )
    );
  };

  const pushListing = (id: string): boolean => {
    setCustomListings((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          return {
            ...item,
            updatedAt: new Date().toISOString(),
            isSpotlight: true,
            lastRepostedAt: new Date().toISOString(),
          };
        }
        return item;
      })
    );
    return true;
  };

  const upgradeVIPTier = (id: string, tier: VIPTier): boolean => {
    setCustomListings((prev) =>
      prev.map((item) => (item.id === id ? { ...item, vipTier: tier, updatedAt: new Date().toISOString() } : item))
    );
    return true;
  };

  const getListingBySlug = (slug: string) => {
    return (
      listings.find((item) => item.slug === slug || item.id === slug) ||
      customListings.find((item) => item.slug === slug || item.id === slug)
    );
  };

  // Listings created in session by currently logged-in landlord
  const userListings = customListings;

  const errorMessage = apiError
    ? ("status" in apiError ? `API Error: ${apiError.status}` : apiError.message)
    : undefined;

  return (
    <ListingContext.Provider
      value={{
        listings,
        userListings,
        isLoading,
        error: errorMessage,
        addListing,
        updateListing,
        deleteListing,
        toggleListingStatus,
        pushListing,
        upgradeVIPTier,
        getListingBySlug,
      }}
    >
      {children}
    </ListingContext.Provider>
  );
}

export function useListings() {
  const context = useContext(ListingContext);
  if (!context) throw new Error("useListings must be used within a ListingProvider");
  return context;
}
