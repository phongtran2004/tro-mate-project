"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { ListingStatus, RoomListing, VIPTier } from "@/types/listing";
import { MOCK_LISTINGS } from "@/data/mockListings";

interface ListingContextType {
  listings: RoomListing[];
  userListings: RoomListing[];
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
  const [listings, setListings] = useState<RoomListing[]>(MOCK_LISTINGS);

  useEffect(() => {
    const saved = localStorage.getItem("tromate_custom_listings");
    if (saved) {
      try {
        const parsed: RoomListing[] = JSON.parse(saved);
        // Ensure standard mock listings always use updated fresh images and data
        const merged = parsed.map((item) => {
          const originalMock = MOCK_LISTINGS.find((m) => m.id === item.id);
          if (originalMock) {
            return {
              ...item,
              images: originalMock.images,
            };
          }
          return item;
        });
        setListings(merged);
      } catch {
        // fallback
      }
    }
  }, []);

  const saveToStorage = (data: RoomListing[]) => {
    setListings(data);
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

    const updated = [newListing, ...listings];
    saveToStorage(updated);
    return newListing;
  };

  const updateListing = (id: string, partial: Partial<RoomListing>) => {
    const updated = listings.map((item) =>
      item.id === id ? { ...item, ...partial, updatedAt: new Date().toISOString() } : item
    );
    saveToStorage(updated);
  };

  const deleteListing = (id: string) => {
    const updated = listings.filter((item) => item.id !== id);
    saveToStorage(updated);
  };

  const toggleListingStatus = (id: string, newStatus: ListingStatus) => {
    const updated = listings.map((item) =>
      item.id === id ? { ...item, status: newStatus, updatedAt: new Date().toISOString() } : item
    );
    saveToStorage(updated);
  };

  const pushListing = (id: string): boolean => {
    const updated = listings.map((item) => {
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
    saveToStorage(updated);
    return true;
  };

  const upgradeVIPTier = (id: string, tier: VIPTier): boolean => {
    const updated = listings.map((item) => {
      if (item.id === id) {
        return {
          ...item,
          vipTier: tier,
          updatedAt: new Date().toISOString(),
        };
      }
      return item;
    });
    saveToStorage(updated);
    return true;
  };

  const getListingBySlug = (slug: string) => {
    return listings.find((item) => item.slug === slug || item.id === slug);
  };

  // Listings created by currently logged-in landlord (e.g. landlord-02 or user)
  const userListings = listings.filter((item) => item.landlord.id === "landlord-02" || item.landlord.name === "Trần Phong");

  return (
    <ListingContext.Provider
      value={{
        listings,
        userListings,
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
