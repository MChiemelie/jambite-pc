// Replaces the legacy document type ($id, $createdAt, etc.)
interface NeonUser {
  id: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface User extends NeonUser {
  fullname: string;
  email: string;
  currentStreak: number;
  longestStreak: number;
  lastPractice?: string | null;
  firstname?: string | null;
  lastname?: string | null;
  location?: string | null;
  birthday?: string | null;
  subjects?: string[];
  gender?: "male" | "female";
  phone?: string | null;
  userId: string;
  emailVerified?: boolean;
  ai?: boolean;
  synced?: boolean;
}
