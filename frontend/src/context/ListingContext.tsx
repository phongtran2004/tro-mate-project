"use client";

import React, { createContext, useContext, useState, useEffect, useMemo } from "react";
import { ListingStatus, RoomListing, VIPTier } from "@/types/listing";
import { useSearchListingsQuery } from "@/store/api/listingApi";
import { MOCK_LISTINGS } from "@/data/mockListings";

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

  // Local listings (user-created via dashboard - not yet saved to backend)
  const [localListings, setLocalListings] = useState<RoomListing[]>([]);

  // Load user-created listings from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem("tromate_custom_listings");
    if (saved) {
      try {
        const parsed: RoomListing[] = JSON.parse(saved);
        // Only keep user-created listings (IDs starting with 'tro-')
        const userCreated = parsed.filter((item) => item.id.startsWith("tro-"));
        setLocalListings(userCreated);
      } catch {
        // fallback - ignore corrupted data
      }
    }
  }, []);

  // Merge API listings with local user-created listings
  const listings = useMemo(() => {
    const apiListings = apiData?.items || [];

    // If API returned data, use it as primary source
    if (apiListings.length > 0) {
      // Merge: local user-created listings first, then API listings
      const apiIds = new Set(apiListings.map((l) => l.id));
      const uniqueLocal = localListings.filter((l) => !apiIds.has(l.id));
      return [...uniqueLocal, ...apiListings];
    }

    // Fallback to mock data if API is not available
    return [...localListings, ...MOCK_LISTINGS];
  }, [apiData, localListings]);

  const saveLocalToStorage = (data: RoomListing[]) => {
    setLocalListings(data);
    localStorage.setItem("tromate_custom_listings", JSON.stringify(data));
  };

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

    const updated = [newListing, ...localListings];
    saveLocalToStorage(updated);
    return newListing;
  };

  const updateListing = (id: string, partial: Partial<RoomListing>) => {
    // Only update local listings
    if (id.startsWith("tro-")) {
      const updated = localListings.map((item) =>
        item.id === id ? { ...item, ...partial, updatedAt: new Date().toISOString() } : item
      );
      saveLocalToStorage(updated);
    }
  };

  const deleteListing = (id: string) => {
    if (id.startsWith("tro-")) {
      const updated = localListings.filter((item) => item.id !== id);
      saveLocalToStorage(updated);
    }
  };

  const toggleListingStatus = (id: string, newStatus: ListingStatus) => {
    if (id.startsWith("tro-")) {
      const updated = localListings.map((item) =>
        item.id === id ? { ...item, status: newStatus, updatedAt: new Date().toISOString() } : item
      );
      saveLocalToStorage(updated);
    }
  };

  const pushListing = (id: string): boolean => {
    if (id.startsWith("tro-")) {
      const updated = localListings.map((item) => {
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
      });
      saveLocalToStorage(updated);
    }
    return true;
  };

  const upgradeVIPTier = (id: string, tier: VIPTier): boolean => {
    if (id.startsWith("tro-")) {
      const updated = localListings.map((item) => {
        if (item.id === id) {
          return {
            ...item,
            vipTier: tier,
            updatedAt: new Date().toISOString(),
          };
        }
        return item;
      });
      saveLocalToStorage(updated);
    }
    return true;
  };

  const getListingBySlug = (slug: string) => {
    return listings.find((item) => item.slug === slug || item.id === slug);
  };

  // Listings created by currently logged-in landlord (local only)
  const userListings = localListings;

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
