"use client";

import useSWR from "swr";
import { getUserData } from "@/services";
import type { User } from "@/types";

export function useUser() {
  const {
    error,
    isLoading,
    data: user,
    mutate,
  } = useSWR<User | null>("/api/user", getUserData, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    dedupingInterval: 30000,
  });

  return {
    user: user as any,
    isLoading,
    isError: !!error,
    mutate,
  };
}
