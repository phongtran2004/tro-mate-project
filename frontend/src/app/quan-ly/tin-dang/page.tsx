"use client";

import React from "react";
import { ListingManager } from "@/components/dashboard/ListingManager";
import { ListingQuestionsPanel } from "@/components/dashboard/ListingQuestionsPanel";

export default function ListingManagerPage() {
  return (
    <div className="space-y-4">
      <ListingQuestionsPanel />
      <ListingManager />
    </div>
  );
}
