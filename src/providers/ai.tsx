"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useAccessState } from "@/hooks/use-access-state";
import { authClient } from "@/libraries/auth";
import { requestAiReview } from "@/libraries/web-api";
import { subscribeNetworkStatus } from "@/services/access-state";
import { useActivationStore, usePracticeGate } from "@/stores/activation";
import { useAuthStore } from "@/stores/auth";

interface AIMessage {
  role: string;
  content: string;
  action?: { label: string; to: string };
}

interface AIContextValue {
  messages: AIMessage[];
  loading: boolean;
  submitNewMessage: (msg: string) => void;
}

export const AIContext = createContext<AIContextValue | null>(null);

function createId() {
  return `pc-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function AIReview({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const loadingRef = useRef(false);
  const offlineAttemptRef = useRef(false);
  const { isOnline } = useAccessState();
  const gate = usePracticeGate();

  const push = useCallback((message: AIMessage) => {
    setMessages((prev) => [...prev, message]);
  }, []);

  // Mobile parity: after an offline attempt, re-check the JWT on reconnect.
  // Never invent an endpoint — authClient.token() is the existing Better Auth
  // client call and routes through the Rust cookie jar.
  useEffect(
    () =>
      subscribeNetworkStatus((status) => {
        if (status !== "online" || !offlineAttemptRef.current) return;
        offlineAttemptRef.current = false;
        void (authClient as any)
          .token()
          .then(({ data, error }: any) => {
            if (error || !data?.token) {
              useAuthStore.setState({ showLaunchReauthPrompt: true });
            }
          })
          .catch(() => {
            useAuthStore.setState({ showLaunchReauthPrompt: true });
          });
      }),
    [],
  );

  const submitNewMessage = useCallback(
    async (msg: string) => {
      if (loadingRef.current) return;
      loadingRef.current = true;
      setLoading(true);

      const finish = () => {
        setLoading(false);
        loadingRef.current = false;
      };

      // Mobile parity: connectivity is checked FIRST. The hint only selects
      // copy; it never disables practice or any other feature.
      if (!isOnline) {
        offlineAttemptRef.current = true;
        push({
          role: "assistant",
          content: "You need internet to use AI review.",
        });
        finish();
        return;
      }

      if (!gate.allowed) {
        push({
          role: "assistant",
          content: "Activate Jambite on this device to use AI review.",
          action: { label: "Activate App", to: "/activate" },
        });
        finish();
        return;
      }

      if (useAuthStore.getState().sessionLost) {
        push({
          role: "assistant",
          content: "Sign in again to use AI review.",
        });
        finish();
        return;
      }

      if (!useAuthStore.getState().user) {
        push({ role: "assistant", content: "Sign in to use AI review." });
        finish();
        return;
      }

      push({ role: "user", content: msg });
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
        if (result.status === 401) {
          useAuthStore.getState().setSessionLost(true);
          push({
            role: "assistant",
            content: "Sign in again to use AI review.",
          });
        } else if (result.status === 0) {
          offlineAttemptRef.current = true;
          push({
            role: "assistant",
            content: "You need internet to use AI review.",
          });
        } else {
          push({ role: "assistant", content: `Error: ${result.error}` });
        }
      } else {
        push({
          role: "assistant",
          content: result.content || "No response",
        });
      }

      finish();
    },
    [gate.allowed, isOnline, push],
  );

  return (
    <AIContext.Provider value={{ messages, loading, submitNewMessage }}>
      {children}
    </AIContext.Provider>
  );
}
