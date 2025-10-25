import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export type CurrentUser = {
  userId: string
  userType?: string
  [key: string]: unknown
} | null

export const getCurrentUser = (): CurrentUser => {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem("user")
    return raw ? JSON.parse(raw) as CurrentUser : null
  } catch {
    return null
  }
}

export const getAccessToken = (): string | null => {
  if (typeof window === "undefined") return null
  try {
    return window.localStorage.getItem("accessToken")
  } catch {
    return null
  }
}

export const getBaseApiUrl = (): string => {
  const url = process.env.NEXT_PUBLIC_BASE_API
  if (!url) {
    throw new Error("API URL not configured (NEXT_PUBLIC_BASE_API)")
  }
  return url
}