import React from "react";
import { useAuthGuard } from "./useAuthGuard";

interface WithAuthOptions {
  redirectTo?: string;
  redirectIfAuthenticated?: boolean;
  loadingComponent?: React.ComponentType;
}

/**
 * Higher-Order Component to protect routes with authentication
 * 
 * @param WrappedComponent - The component to protect
 * @param options - Configuration options
 * @param options.redirectTo - Where to redirect if not authenticated (default: "/")
 * @param options.redirectIfAuthenticated - If true, redirects authenticated users away (for login/signup pages)
 * @param options.loadingComponent - Custom loading component to show while checking auth
 * @returns Protected component
 * 
 * @example
 * // Protect a page component
 * export default withAuth(MyPageComponent);
 * 
 * @example
 * // Protect with custom loading component
 * export default withAuth(MyPageComponent, {
 *   loadingComponent: () => <div>Checking authentication...</div>
 * });
 * 
 * @example
 * // Redirect authenticated users away (for login page)
 * export default withAuth(LoginPage, {
 *   redirectIfAuthenticated: true,
 *   redirectTo: "/home"
 * });
 */
export function withAuth<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  options: WithAuthOptions = {}
) {
  const {
    redirectTo = "/",
    redirectIfAuthenticated = false,
    loadingComponent: LoadingComponent = DefaultLoadingComponent,
  } = options;

  const WithAuthComponent = (props: P) => {
    const { isLoading } = useAuthGuard({
      redirectTo,
      redirectIfAuthenticated,
    });

    if (isLoading) {
      return <LoadingComponent />;
    }

    return <WrappedComponent {...props} />;
  };

  // Set display name for debugging
  WithAuthComponent.displayName = `withAuth(${WrappedComponent.displayName || WrappedComponent.name})`;

  return WithAuthComponent;
}

/**
 * Default loading component shown while checking authentication
 */
const DefaultLoadingComponent: React.FC = () => {
  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500 mx-auto mb-4"></div>
        <p>Loading...</p>
      </div>
    </div>
  );
};

/**
 * HOC specifically for public routes (like login/signup) that should redirect if user is already authenticated
 */
export function withPublicRoute<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  redirectTo: string = "/home"
) {
  return withAuth(WrappedComponent, {
    redirectIfAuthenticated: true,
    redirectTo,
  });
}

/**
 * HOC specifically for protected routes that require authentication
 */
export function withProtectedRoute<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  redirectTo: string = "/"
) {
  return withAuth(WrappedComponent, {
    redirectIfAuthenticated: false,
    redirectTo,
  });
}
