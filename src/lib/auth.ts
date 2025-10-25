/**
 * Utility functions for authentication and data cleanup
 */

/**
 * Clears all authentication and user data from localStorage and sessionStorage
 */
export const clearAllAuthData = (): void => {
  try {
    // Clear all localStorage items
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    localStorage.removeItem("idToken");
    localStorage.removeItem("user");
    
    // Clear all sessionStorage items
    sessionStorage.removeItem("signupEmail");
    sessionStorage.removeItem("signupPassword");
    sessionStorage.removeItem("signupUserId");
    sessionStorage.removeItem("obName");
    sessionStorage.removeItem("obPhoneCode");
    sessionStorage.removeItem("obPhoneNumber");
    sessionStorage.removeItem("obGender");
    sessionStorage.removeItem("obDob");
    sessionStorage.removeItem("selectedInterests");
    sessionStorage.removeItem("fpEmail");
    sessionStorage.removeItem("ix_last_checkout");
    
    // Dispatch custom event to notify components of auth state change
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("authStateChanged", { detail: { isAuthenticated: false } }));
    }
  } catch (error) {
    // Ignore errors during cleanup
    console.warn("Error clearing auth data:", error);
  }
};

/**
 * Sets authentication data and notifies components
 */
export const setAuthData = (tokens: { accessToken: string; refreshToken: string; idToken: string }, user: any): void => {
  try {
    localStorage.setItem("accessToken", tokens.accessToken);
    localStorage.setItem("refreshToken", tokens.refreshToken);
    localStorage.setItem("idToken", tokens.idToken);
    localStorage.setItem("user", JSON.stringify(user));
    
    // Dispatch custom event to notify components of auth state change
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("authStateChanged", { detail: { isAuthenticated: true } }));
    }
  } catch (error) {
    console.warn("Error setting auth data:", error);
  }
};

/**
 * Sets guest authentication data using placeholder tokens.
 * This allows the app to treat the session as authenticated while
 * clearly marking it as a guest session via token strings.
 */
export const setGuestAuthData = (user: any): void => {
  try {
    localStorage.setItem("accessToken", "guest");
    localStorage.setItem("refreshToken", "guest");
    localStorage.setItem("idToken", "guest");
    localStorage.setItem("user", JSON.stringify(user));

    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("authStateChanged", { detail: { isAuthenticated: true } }));
    }
  } catch (error) {
    console.warn("Error setting guest auth data", error);
  }
};

/**
 * Checks if user is authenticated by verifying localStorage data
 */
export const isAuthenticated = (): boolean => {
  try {
    // Ensure we're on the client side
    if (typeof window === "undefined") {
      return false;
    }

    const accessToken = localStorage.getItem("accessToken");
    const user = localStorage.getItem("user");
    
    // Check if both exist and are not empty/null
    if (!accessToken || !user) {
      return false;
    }

    // Additional validation for guest tokens
    if (accessToken === "guest") {
      return true; // Guest users are considered authenticated
    }

    // For real tokens, ensure they're not just empty strings
    if (accessToken.trim() === "" || user.trim() === "") {
      return false;
    }

    // Try to parse user data to ensure it's valid JSON
    try {
      JSON.parse(user);
      return true;
    } catch {
      return false;
    }
  } catch (error) {
    console.warn("Error checking authentication:", error);
    return false;
  }
};

/**
 * Gets the current user object from localStorage
 * @returns User object or null if not found/invalid
 */
export const getUser = (): any | null => {
  try {
    if (typeof window === "undefined") return null;
    const userData = localStorage.getItem("user");
    return userData ? JSON.parse(userData) : null;
  } catch {
    return null;
  }
};

/**
 * Checks if the current user is a guest user
 * @returns True if user is a guest, false otherwise
 */
export const isGuest = (): boolean => {
  try {
    if (typeof window === "undefined") return false;
    const accessToken = localStorage.getItem("accessToken");
    return accessToken === "guest";
  } catch {
    return false;
  }
};

/**
 * Gets the current user's ID
 * @returns User ID or null if not found
 */
export const getUserId = (): string | null => {
  const user = getUser();
  return user?.userId || user?._id || null;
};

/**
 * Gets the current user's access token
 * @returns Access token or null if not found
 */
export const getAccessToken = (): string | null => {
  try {
    if (typeof window === "undefined") return null;
    return localStorage.getItem("accessToken");
  } catch {
    return null;
  }
};

/**
 * Checks if user has a valid session (not guest)
 * @returns True if user has a real account, false if guest or not authenticated
 */
export const hasValidSession = (): boolean => {
  return isAuthenticated() && !isGuest();
};

/**
 * Requires authentication - throws error if not authenticated
 * Use this in components that absolutely need authentication
 * @throws Error if user is not authenticated
 */
export const requireAuth = (): void => {
  if (!isAuthenticated()) {
    throw new Error("Authentication required");
  }
};