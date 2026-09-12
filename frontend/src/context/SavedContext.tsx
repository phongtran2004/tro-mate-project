"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import { RoomListing } from "@/types/listing";
import { useAuth } from "@/context/AuthContext";
import { useAppSelector } from "@/store/hooks";
import {
  useGetMyFavoritesQuery,
  useAddFavoriteMutation,
  useRemoveFavoriteMutation,
} from "@/store/api/favoriteApi";
import { toast } from "sonner";

interface SavedContextType {
  savedListingIds: string[];
  savedListings: RoomListing[];
  viewHistory: RoomListing[];
  toggleSave: (listingId: string) => boolean;
  isSaved: (listingId: string) => boolean;
  addToHistory: (listing: RoomListing) => void;
  clearHistory: () => void;
  isLoading: boolean;
}

const SavedContext = createContext<SavedContextType | undefined>(undefined);

export function SavedProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, openAuthModal } = useAuth();
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const isHydrated = useAppSelector((state) => state.auth.isHydrated);

  // Clean up legacy unauthenticated localStorage items
  useEffect(() => {
    localStorage.removeItem("tromate_saved_ids");
    localStorage.removeItem("tromate_history_listings");
  }, []);

  // Only query API when authenticated
  const shouldQueryApi = isHydrated && isAuthenticated && !!accessToken;

  // ── API-backed favorites (when authenticated) ──
  const {
    data: favoritesData,
    isLoading: isFavoritesLoading,
  } = useGetMyFavoritesQuery({ limit: 100 }, { skip: !shouldQueryApi });

  const [addFavorite] = useAddFavoriteMutation();
  const [removeFavorite] = useRemoveFavoriteMutation();

  // ── View history (strictly for authenticated user, max 20 items) ──
  const [historyListings, setHistoryListings] = useState<RoomListing[]>([]);

  useEffect(() => {
    if (isAuthenticated && user?.id) {
      const stored = localStorage.getItem(`tromate_history_${user.id}`);
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          setHistoryListings(Array.isArray(parsed) ? parsed.slice(0, 20) : []);
        } catch {
          setHistoryListings([]);
        }
      } else {
        setHistoryListings([]);
      }
    } else {
      setHistoryListings([]);
    }
  }, [isAuthenticated, user?.id]);

  // ── Derived values ──
  const savedListingIds = useMemo(() => {
    if (shouldQueryApi && favoritesData) {
      return favoritesData.items.map((item) => item.id);
    }
    return [];
  }, [shouldQueryApi, favoritesData]);

  const savedListings = useMemo(() => {
    if (shouldQueryApi && favoritesData) {
      return favoritesData.items;
    }
    return [];
  }, [shouldQueryApi, favoritesData]);

  // ── Optimistic update state for instant UI feedback ──
  const [optimisticAdds, setOptimisticAdds] = useState<Set<string>>(new Set());
  const [optimisticRemoves, setOptimisticRemoves] = useState<Set<string>>(new Set());

  const isSaved = useCallback((listingId: string): boolean => {
    if (!isAuthenticated) return false;
    if (optimisticAdds.has(listingId)) return true;
    if (optimisticRemoves.has(listingId)) return false;

    if (shouldQueryApi && favoritesData) {
      return favoritesData.items.some((item) => item.id === listingId);
    }
    return false;
  }, [isAuthenticated, shouldQueryApi, favoritesData, optimisticAdds, optimisticRemoves]);

  const toggleSave = useCallback((listingId: string): boolean => {
    // 1. Must be logged in to save listing
    if (!isAuthenticated) {
      toast.info("Vui lòng đăng nhập để lưu tin đăng phòng trọ!");
      openAuthModal("LOGIN");
      return false;
    }

    const currentlySaved = isSaved(listingId);

    if (currentlySaved) {
      // Optimistic remove
      setOptimisticRemoves((prev) => new Set(prev).add(listingId));
      removeFavorite(listingId)
        .unwrap()
        .then(() => {
          toast.info("Đã bỏ lưu tin đăng phòng trọ");
        })
        .catch(() => {
          toast.error("Không thể bỏ lưu tin, vui lòng thử lại sau");
        })
        .finally(() => {
          setOptimisticRemoves((prev) => {
            const next = new Set(prev);
            next.delete(listingId);
            return next;
          });
        });
      return false;
    } else {
      // Optimistic add
      setOptimisticAdds((prev) => new Set(prev).add(listingId));
      addFavorite(listingId)
        .unwrap()
        .then(() => {
          toast.success("Đã lưu tin đăng vào danh sách yêu thích!");
        })
        .catch(() => {
          toast.error("Không thể lưu tin, vui lòng thử lại sau");
        })
        .finally(() => {
          setOptimisticAdds((prev) => {
            const next = new Set(prev);
            next.delete(listingId);
            return next;
          });
        });
      return true;
    }
  }, [isAuthenticated, isSaved, addFavorite, removeFavorite, openAuthModal]);

  const addToHistory = useCallback((listing: RoomListing) => {
    // Only track viewing history for logged-in users
    if (!isAuthenticated || !user?.id) return;

    setHistoryListings((prev) => {
      const filtered = prev.filter((item) => item.id !== listing.id);
      // STRICT LIMIT: Maximum 20 most recently viewed listings
      const updated = [listing, ...filtered].slice(0, 20);
      localStorage.setItem(`tromate_history_${user.id}`, JSON.stringify(updated));
      return updated;
    });
  }, [isAuthenticated, user?.id]);

  const clearHistory = useCallback(() => {
    setHistoryListings([]);
    if (user?.id) {
      localStorage.removeItem(`tromate_history_${user.id}`);
    }
  }, [user?.id]);

  return (
    <SavedContext.Provider
      value={{
        savedListingIds,
        savedListings,
        viewHistory: historyListings,
        toggleSave,
        isSaved,
        addToHistory,
        clearHistory,
        isLoading: isFavoritesLoading,
      }}
    >
      {children}
    </SavedContext.Provider>
  );
}

export function useSaved() {
  const context = useContext(SavedContext);
  if (!context) throw new Error("useSaved must be used within a SavedProvider");
  return context;
}
