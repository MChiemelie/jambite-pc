"use client";

import { useContext } from "react";
import { AIContext } from "@/providers/ai";

export function useAIReviewStream() {
  const ctx = useContext(AIContext);
  if (!ctx) {
    return {
      messages: [],
      loading: false,
      submitNewMessage: () => {},
    };
  }
  return ctx;
}
