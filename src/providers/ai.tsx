"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useRef,
  useState,
} from "react";
import { requestAiReview } from "@/libraries/web-api";
import { useActivationStore } from "@/stores/activation";

interface AIContextValue {
  messages: { role: string; content: string }[];
  loading: boolean;
  submitNewMessage: (msg: string) => void;
}

export const AIContext = createContext<AIContextValue | null>(null);

function createId() {
  return `pc-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function AIReview({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<{ role: string; content: string }[]>(
    [],
  );
  const [loading, setLoading] = useState(false);
  const loadingRef = useRef(false);

  const submitNewMessage = useCallback(async (msg: string) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);

    if (!navigator.onLine) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "You are offline. An internet connection is required to ask AI for question explanations.",
        },
      ]);
      setLoading(false);
      loadingRef.current = false;
      return;
    }

    const isActivated = useActivationStore.getState().isActivated;
    if (!isActivated) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "AI is not enabled for your account." },
      ]);
      setLoading(false);
      loadingRef.current = false;
      return;
    }

    setMessages((prev) => [...prev, { role: "user", content: msg }]);

    const productId = useActivationStore.getState().productId;
    const result = await requestAiReview(
      [
        {
          id: createId(),
          role: "user",
          parts: [{ type: "text", text: msg }],
        },
      ],
      productId,
    );

    if (result.error) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `Error: ${result.error}` },
      ]);
    } else {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: result.content || "No response" },
      ]);
    }

    setLoading(false);
    loadingRef.current = false;
  }, []);

  return (
    <AIContext.Provider value={{ messages, loading, submitNewMessage }}>
      {children}
    </AIContext.Provider>
  );
}
