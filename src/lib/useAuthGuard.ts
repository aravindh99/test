import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { isAuthenticated } from "./auth";

/**
 * Public routes that don't require authentication
 */
const PUBLIC_ROUTES = [
  "/",
  "/signup",
  "/signup/referral",
  "/verify",
  "/update",
  "/interests",
  "/auth/callback",
  "/forgot-password",
  "/forgot-password/verify",
  "/forgot-password/reset",
];

/**
 * Check if a route is public (doesn't require authentication)
 */
const isPublicRoute = (pathname: string): boolean => {
  return PUBLIC_ROUTES.some((route) => {
    // Exact match or starts with the route (for nested routes)
    return pathname === route || pathname.startsWith(`${route}/`);
  });
};

interface UseAuthGuardOptions {
  redirectTo?: string;
  redirectIfAuthenticated?: boolean;
}

interface UseAuthGuardReturn {
  isLoading: boolean;
  isAuthenticated: boolean;
}

/**
 * Custom hook to protect routes with authentication
 * 
 * @param options - Configuration options
 * @param options.redirectTo - Where to redirect if not authenticated (default: "/")
 * @param options.redirectIfAuthenticated - If true, redirects authenticated users away (for login/signup pages)
 * @returns Object with loading state and authentication status
 * 
 * @example
 * // In a protected page component
 * const { isLoading } = useAuthGuard();
 * if (isLoading) return <LoadingSpinner />;
 * 
 * @example
 * // In login page (redirect if already logged in)
 * useAuthGuard({ redirectIfAuthenticated: true, redirectTo: "/home" });
 */
export const useAuthGuard = (
  options: UseAuthGuardOptions = {}
): UseAuthGuardReturn => {
  const { redirectTo = "/", redirectIfAuthenticated = false } = options;
  const router = useRouter();
  const pathname = usePathname();
  const [isLoading, setIsLoading] = useState(true);
  const [isAuth, setIsAuth] = useState(false);

  useEffect(() => {
    // Wait for client-side hydration
    if (typeof window === "undefined") {
      return;
    }

    const checkAuth = () => {
      const authenticated = isAuthenticated();
      setIsAuth(authenticated);
      setIsLoading(false);

      // If this is a public route, no redirect needed
      if (isPublicRoute(pathname)) {
        return;
      }

      // Handle redirects based on authentication state
      if (redirectIfAuthenticated && authenticated) {
        // Redirect authenticated users away (e.g., from login page)
        router.replace(redirectTo);
      } else if (!redirectIfAuthenticated && !authenticated) {
        // Redirect unauthenticated users to login
        router.replace(redirectTo);
      }
    };

    checkAuth();

    // Listen for auth state changes
    const handleAuthStateChange = () => {
      checkAuth();
    };

    window.addEventListener("authStateChanged", handleAuthStateChange);

    return () => {
      window.removeEventListener("authStateChanged", handleAuthStateChange);
    };
  }, [router, pathname, redirectTo, redirectIfAuthenticated]);

  return {
    isLoading,
    isAuthenticated: isAuth,
  };
};

/**
 * Helper to check if current route is public
 */
export const useIsPublicRoute = (): boolean => {
  const pathname = usePathname();
  return isPublicRoute(pathname);
};

