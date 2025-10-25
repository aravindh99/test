/**
 * Companion management utilities for localStorage and backend synchronization
 */

export type Companion = "Omniscience" | "Eddie" | "Luna";

/**
 * Gets the current companion from localStorage user object
 * @returns The selected companion or "Omniscience" as default
 */
export const getCompanion = (): Companion => {
  try {
    if (typeof window === "undefined") return "Omniscience";
    
    const userStr = localStorage.getItem("user");
    if (!userStr) return "Omniscience";
    
    const user = JSON.parse(userStr);
    const companion = user?.companion;
    
    // Validate companion value
    if (companion === "Omniscience" || companion === "Eddie" || companion === "Luna") {
      return companion;
    }
    
    return "Omniscience";
  } catch (error) {
    console.warn("Error getting companion from localStorage:", error);
    return "Omniscience";
  }
};

/**
 * Sets companion in localStorage user object
 * @param companion The companion to set
 */
export const setCompanionLocal = (companion: Companion): void => {
  try {
    if (typeof window === "undefined") return;
    
    const userStr = localStorage.getItem("user");
    if (!userStr) {
      console.warn("No user data found in localStorage");
      return;
    }
    
    const user = JSON.parse(userStr);
    user.companion = companion;
    localStorage.setItem("user", JSON.stringify(user));
    
    // Dispatch event to notify components of companion change
    window.dispatchEvent(new CustomEvent("companionChanged", { 
      detail: { companion } 
    }));
  } catch (error) {
    console.warn("Error setting companion in localStorage:", error);
  }
};

/**
 * Updates companion in both localStorage and backend
 * @param companion The companion to set
 * @param userId The user ID for backend update
 * @param token The access token for authentication
 * @returns Promise that resolves when both updates are complete
 */
export const setCompanion = async (
  companion: Companion, 
  userId: string, 
  token: string
): Promise<void> => {
  try {
    // Update localStorage immediately for responsive UI
    setCompanionLocal(companion);
    
    // Update backend
    const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;
    if (!baseApiUrl) {
      throw new Error("API URL not configured");
    }
    
    const response = await fetch(`${baseApiUrl}/api/ix-user-service/users/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ companion })
    });
    
    if (!response.ok) {
      throw new Error(`Backend update failed: ${response.status} ${response.statusText}`);
    }
    
    console.log(`Companion updated to ${companion} in both localStorage and backend`);
  } catch (error) {
    console.error("Error updating companion:", error);
    
    // If backend update failed, try to revert localStorage
    // This is a best-effort attempt to maintain consistency
    try {
      const userStr = localStorage.getItem("user");
      if (userStr) {
        const user = JSON.parse(userStr);
        // Remove the companion field to force a fresh fetch
        delete user.companion;
        localStorage.setItem("user", JSON.stringify(user));
      }
    } catch (revertError) {
      console.warn("Error reverting localStorage after backend failure:", revertError);
    }
    
    throw error;
  }
};

/**
 * Fetches companion from backend and syncs with localStorage
 * @param userId The user ID
 * @param token The access token
 * @returns Promise that resolves with the companion from backend
 */
export const fetchCompanionFromBackend = async (
  userId: string, 
  token: string
): Promise<Companion> => {
  try {
    const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;
    if (!baseApiUrl) {
      throw new Error("API URL not configured");
    }
    
    // Log the request details for debugging
    console.log("Fetching companion from backend:", {
      userId,
      tokenLength: token?.length,
      url: `${baseApiUrl}/api/ix-user-service/users/${encodeURIComponent(userId)}`
    });
    
    const response = await fetch(`${baseApiUrl}/api/ix-user-service/users/${encodeURIComponent(userId)}`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    if (!response.ok) {
      const errorText = await response.text().catch(() => 'Unknown error');
      console.error(`Failed to fetch user data: ${response.status} ${response.statusText}`, {
        userId,
        url: `${baseApiUrl}/api/ix-user-service/users/${encodeURIComponent(userId)}`,
        errorText
      });
      throw new Error(`Failed to fetch user data: ${response.status} ${response.statusText}`);
    }
    
    const data = await response.json();
    const backendCompanion = data?.data?.companion;
    
    // Validate companion from backend
    if (backendCompanion === "Omniscience" || backendCompanion === "Eddie" || backendCompanion === "Luna") {
      // Update localStorage to match backend
      setCompanionLocal(backendCompanion);
      return backendCompanion;
    }
    
    // If backend doesn't have a valid companion, use default
    setCompanionLocal("Omniscience");
    return "Omniscience";
  } catch (error) {
    console.error("Error fetching companion from backend:", error);
    return getCompanion(); // Fallback to localStorage
  }
};

/**
 * Syncs companion between localStorage and backend
 * @param userId The user ID
 * @param token The access token
 * @returns Promise that resolves with the final companion value
 */
export const syncCompanion = async (
  userId: string, 
  token: string
): Promise<Companion> => {
  try {
    const localCompanion = getCompanion();
    
    // Validate userId and token before making the request
    if (!userId || !token) {
      console.warn("Invalid userId or token for companion sync, using localStorage");
      return localCompanion;
    }
    
    // Check if this is a guest user (they might not exist in backend)
    if (userId === "guest" || userId.startsWith("guest_")) {
      console.log("Guest user detected, skipping backend sync");
      return localCompanion;
    }
    
    const backendCompanion = await fetchCompanionFromBackend(userId, token);
    
    // If they differ, backend takes precedence
    if (localCompanion !== backendCompanion) {
      console.log(`Companion synced: localStorage had ${localCompanion}, backend had ${backendCompanion}`);
      return backendCompanion;
    }
    
    return localCompanion;
  } catch (error) {
    console.error("Error syncing companion:", error);
    // For 404 errors specifically, log more details but still fallback gracefully
    if (error instanceof Error && error.message.includes('404')) {
      console.warn("User not found in backend (404), using localStorage companion. This might indicate the user account doesn't exist or the userId is invalid.");
    }
    return getCompanion(); // Fallback to localStorage
  }
};
