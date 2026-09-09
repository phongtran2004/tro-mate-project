"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { RoomListing } from "@/types/listing";
import { MOCK_LISTINGS } from "@/data/mockListings";

interface SavedContextType {
  savedListingIds: string[];
  savedListings: RoomListing[];
  viewHistory: RoomListing[];
  toggleSave: (listingId: string) => boolean;
  isSaved: (listingId: string) => boolean;
  addToHistory: (listing: RoomListing) => void;
  clearHistory: () => void;
}

const SavedContext = createContext<SavedContextType | undefined>(undefined);

export function SavedProvider({ children }: { children: React.ReactNode }) {
  const [savedListingIds, setSavedListingIds] = useState<string[]>(["tro-101", "tro-102"]);
  const [historyIds, setHistoryIds] = useState<string[]>(["tro-101", "tro-103", "tro-104"]);

  useEffect(() => {
    const localSaved = localStorage.getItem("tromate_saved_ids");
    if (localSaved) {
      try {
        setSavedListingIds(JSON.parse(localSaved));
      } catch {
        // ignore
      }
    }
    const localHistory = localStorage.getItem("tromate_history_ids");
    if (localHistory) {
      try {
        setHistoryIds(JSON.parse(localHistory));
      } catch {
        // ignore
      }
    }
  }, []);

  const toggleSave = (listingId: string): boolean => {
    let isNowSaved = false;
    setSavedListingIds((prev) => {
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
  };

  const isSaved = (listingId: string): boolean => {
    return savedListingIds.includes(listingId);
  };

  const addToHistory = (listing: RoomListing) => {
    setHistoryIds((prev) => {
      const filtered = prev.filter((id) => id !== listing.id);
      const updated = [listing.id, ...filtered].slice(0, 20);
      localStorage.setItem("tromate_history_ids", JSON.stringify(updated));
      return updated;
    });
  };

  const clearHistory = () => {
    setHistoryIds([]);
    localStorage.removeItem("tromate_history_ids");
  };

  const savedListings = MOCK_LISTINGS.filter((item) => savedListingIds.includes(item.id));
  const viewHistory = historyIds
    .map((id) => MOCK_LISTINGS.find((item) => item.id === id))
    .filter((item): item is RoomListing => !!item);

  return (
    <SavedContext.Provider
      value={{
        savedListingIds,
        savedListings,
        viewHistory,
        toggleSave,
        isSaved,
        addToHistory,
        clearHistory,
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
