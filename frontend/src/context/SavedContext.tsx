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
  const { isAuthenticated } = useAuth();
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const isHydrated = useAppSelector((state) => state.auth.isHydrated);

  // Only query API when:
  // 1. Auth state is hydrated from localStorage
  // 2. User is actually authenticated with a valid token
  const shouldQueryApi = isHydrated && isAuthenticated && !!accessToken;

  // ── API-backed favorites (when authenticated) ──
  const {
    data: favoritesData,
    isLoading: isFavoritesLoading,
    error: _favoritesError, // capture error to prevent unhandled rejection
  } = useGetMyFavoritesQuery({ limit: 100 }, { skip: !shouldQueryApi });

  const [addFavorite] = useAddFavoriteMutation();
  const [removeFavorite] = useRemoveFavoriteMutation();

  // ── Local storage fallback (when not authenticated) ──
  const [localSavedIds, setLocalSavedIds] = useState<string[]>([]);

  useEffect(() => {
    if (!isAuthenticated && typeof window !== 'undefined') {
      const stored = localStorage.getItem("tromate_saved_ids");
      if (stored) {
        try { setLocalSavedIds(JSON.parse(stored)); } catch (_e) { /* ignore */ }
      }
    }
  }, [isAuthenticated]);

  // ── View history (always local) ──
  const [historyListings, setHistoryListings] = useState<RoomListing[]>([]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem("tromate_history_listings");
      if (stored) {
        try { setHistoryListings(JSON.parse(stored)); } catch (_e) { /* ignore */ }
      }
    }
  }, []);

  // ── Derived values ──
  const savedListingIds = useMemo(() => {
    if (shouldQueryApi && favoritesData) {
      return favoritesData.items.map((item) => item.id);
    }
    return localSavedIds;
  }, [shouldQueryApi, favoritesData, localSavedIds]);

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
    if (optimisticAdds.has(listingId)) return true;
    if (optimisticRemoves.has(listingId)) return false;

    if (shouldQueryApi && favoritesData) {
      return favoritesData.items.some((item) => item.id === listingId);
    }
    return localSavedIds.includes(listingId);
  }, [shouldQueryApi, favoritesData, localSavedIds, optimisticAdds, optimisticRemoves]);

  const toggleSave = useCallback((listingId: string): boolean => {
    const currentlySaved = isSaved(listingId);

    if (shouldQueryApi) {
      if (currentlySaved) {
        // Optimistic remove
        setOptimisticRemoves((prev) => new Set(prev).add(listingId));
        removeFavorite(listingId)
          .unwrap()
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
          .finally(() => {
            setOptimisticAdds((prev) => {
              const next = new Set(prev);
              next.delete(listingId);
              return next;
            });
          });
        return true;
      }
    } else {
      // Local storage mode (not authenticated)
      let isNowSaved = false;
      setLocalSavedIds((prev) => {
        let updated: string[];
        if (prev.includes(listingId)) {
          updated = prev.filter((id) => id !== listingId);
          isNowSaved = false;
        } else {
          updated = [listingId, ...prev];
          isNowSaved = true;
        }
        localStorage.setItem("tromate_saved_ids", JSON.stringify(updated));
        return updated;
      });
      return isNowSaved;
    }
  }, [shouldQueryApi, isSaved, addFavorite, removeFavorite]);

  const addToHistory = useCallback((listing: RoomListing) => {
    setHistoryListings((prev) => {
      const filtered = prev.filter((item) => item.id !== listing.id);
      const updated = [listing, ...filtered].slice(0, 20);
      localStorage.setItem("tromate_history_listings", JSON.stringify(updated));
      return updated;
    });
  }, []);

  const clearHistory = useCallback(() => {
    setHistoryListings([]);
    localStorage.removeItem("tromate_history_listings");
  }, []);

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
