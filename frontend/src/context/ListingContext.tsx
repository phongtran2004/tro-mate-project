"use client";

import React, { createContext, useContext, useState, useEffect, useMemo } from "react";
import { ListingStatus, RoomListing, VIPTier } from "@/types/listing";
import { useSearchListingsQuery } from "@/store/api/listingApi";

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
  // Fetch listings from backend API (page 1, limit 100 for homepage/browse)
  const { data: apiData, isLoading, error: apiError } = useSearchListingsQuery(
    { limit: 100 },
    { refetchOnMountOrArgChange: 300 }, // refetch every 5 minutes
  );

  // Load listings strictly from Database API and purge old storage
  useEffect(() => {
    localStorage.removeItem("tromate_custom_listings");
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("tromate_session_listings");
    }
  }, []);

  // 100% pure Database listings via RTK Query
  const listings = useMemo(() => {
    return apiData?.items || [];
  }, [apiData]);

  const [customListings, setCustomListings] = useState<RoomListing[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = sessionStorage.getItem("tromate_session_listings");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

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
        views: 1,
        leadsCount: 0,
        savedCount: 0,
        rankPosition: 1,
        rankTotal: listings.length + 1,
      },
    };

    setCustomListings((prev) => {
      const next = [newListing, ...prev];
      if (typeof window !== "undefined") {
        try {
          sessionStorage.setItem("tromate_session_listings", JSON.stringify(next));
        } catch {}
      }
      return next;
    });
    return newListing;
  };

  const updateListing = (id: string, partial: Partial<RoomListing>) => {
    setCustomListings((prev) => {
      const next = prev.map((item) =>
        item.id === id ? { ...item, ...partial, updatedAt: new Date().toISOString() } : item
      );
      if (typeof window !== "undefined") {
        try {
          sessionStorage.setItem("tromate_session_listings", JSON.stringify(next));
        } catch {}
      }
      return next;
    });
  };

  const deleteListing = (id: string) => {
    setCustomListings((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (typeof window !== "undefined") {
        try {
          sessionStorage.setItem("tromate_session_listings", JSON.stringify(next));
        } catch {}
      }
      return next;
    });
  };

  const toggleListingStatus = (id: string, newStatus: ListingStatus) => {
    setCustomListings((prev) => {
      const next = prev.map((item) =>
        item.id === id ? { ...item, status: newStatus, updatedAt: new Date().toISOString() } : item
      );
      if (typeof window !== "undefined") {
        try {
          sessionStorage.setItem("tromate_session_listings", JSON.stringify(next));
        } catch {}
      }
      return next;
    });
  };

  const pushListing = (id: string): boolean => {
    setCustomListings((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          return {
            ...item,
            updatedAt: new Date().toISOString(),
            performance: {
              ...item.performance,
              views: item.performance.views + Math.floor(Math.random() * 50 + 20),
            },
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
    const directMatch =
      listings.find((item) => item.slug === slug || item.id === slug) ||
      customListings.find((item) => item.slug === slug || item.id === slug);
    if (directMatch) return directMatch;

    if (typeof window !== "undefined") {
      try {
        const saved = sessionStorage.getItem("tromate_session_listings");
        if (saved) {
          const list: RoomListing[] = JSON.parse(saved);
          return list.find((item) => item.slug === slug || item.id === slug);
        }
      } catch {}
    }
    return undefined;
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
