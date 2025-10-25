"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import axios from "axios";
import { setAuthData, setGuestAuthData } from "@/lib/auth";
import { withPublicRoute } from "@/lib/withAuth";

// Validation schema
const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type LoginFormData = z.infer<typeof loginSchema>;

interface LoginResponse {
  statusCode: number;
  timestamp: string;
  method: string;
  path: string;
  message: string;
  data: {
    message: string;
    user: {
      _id: string;
      email: string;
      name: string;
      isEmailVerified: boolean;
      userId: string;
      availableAiTokens: number;
      companion: string;
      gender: string;
      stripeCustomerId: string;
    };
    tokens: {
      accessToken: string;
      refreshToken: string;
      idToken: string;
    };
  };
}

function Home() {
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const [ssoLoading, setSsoLoading] = useState<"google" | "facebook" | null>(null);
  const [error, setError] = useState("");
  const [isClient, setIsClient] = useState(false);
  const router = useRouter();

  // Check if user is already authenticated (but don't redirect automatically)
  const checkAuth = useCallback(() => {
    try {
      const accessToken = localStorage.getItem("accessToken");
      const userData = localStorage.getItem("user");

      if (accessToken && userData) {
        // User is already logged in, but let AuthBlocker handle the redirect
        console.log("User already authenticated");
      }
    } catch (error) {
      console.error("Error checking auth:", error);
    }
  }, []);

  // Ensure we're on the client side and handle auth
  useEffect(() => {
    setIsClient(true);
    
    if (typeof window !== 'undefined') {
      // Check for OAuth callback code in URL
      const urlParams = new URLSearchParams(window.location.search);
      const code = urlParams.get('code');
      
      if (code) {
        // Redirect to proper callback handler
        router.replace(`/auth/callback?code=${encodeURIComponent(code)}`);
        return;
      }
      
      // Check auth immediately on client side
      checkAuth();
    }
  }, [checkAuth, router]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = useCallback(async (data: LoginFormData) => {
    if (!isClient) return;
    
    setIsLoading(true);
    setError("");

    try {
      // Call backend API directly - use NEXT_PUBLIC_ prefix for client-side access
      const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;
      
      if (!baseApiUrl) {
        setError("API URL not configured. Please check environment variables.");
        return;
      }
      
      const response = await axios.post<LoginResponse>(
        `${baseApiUrl}/api/ix-user-service/users/login`,
        {
          email: data.email,
          password: data.password,
        },
        {
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      if (response.data.statusCode === 201) {
        // Store tokens and user data using utility function
        setAuthData(response.data.data.tokens, response.data.data.user);

        // Redirect to subscription page using router
        router.replace("/home");
      } else {
        setError("Login failed. Please check your credentials.");
      }
    } catch (err: any) {
      console.error("Login error:", err);
      if (err.response?.data?.error) {
        setError(err.response.data.error);
      } else if (err.response?.status === 401) {
        setError("Invalid email or password. Please try again.");
      } else {
        setError("An error occurred. Please try again later.");
      }
    } finally {
      setIsLoading(false);
    }
  }, [isClient, router]);

  const handleGuestSignIn = useCallback(async () => {
    if (!isClient) return;
    setError("");
    setGuestLoading(true);
    try {
      const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;
      if (!baseApiUrl) {
        setError("API URL not configured. Please check environment variables.");
        return;
      }

      // Generate a fresh UUID per request to avoid clashes
      const deviceId = (typeof crypto !== "undefined" && "randomUUID" in crypto)
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

      // Get public IP
      let ipAddress = "0.0.0.0";
      try {
        const ipRes = await fetch("https://api.ipify.org?format=json");
        const ipJson = await ipRes.json();
        if (ipJson?.ip) ipAddress = ipJson.ip;
      } catch {}

      const res = await axios.post(
        `${baseApiUrl}/api/ix-user-service/users/create-guest`,
        { userId: deviceId, ipAddress },
        { headers: { "Content-Type": "application/json" } }
      );

      const guestUser = res?.data?.data?.user;
      if (guestUser) {
        // API returns only user. Store as guest session with placeholder tokens
        setGuestAuthData(guestUser);
        router.replace("/home");
      } else {
        setError("Guest sign-in failed. Please try again.");
      }
    } catch (e: any) {
      setError(e?.response?.data?.error || "Guest sign-in failed. Please try again later.");
    } finally {
      setGuestLoading(false);
    }
  }, [isClient, router]);

  const handleSso = useCallback(async (provider: "google" | "facebook") => {
    if (!isClient || ssoLoading) return;
    setError("");
    setSsoLoading(provider);
    try {
      const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;
      if (!baseApiUrl) {
        setError("API URL not configured. Please check environment variables.");
        return;
      }
      const res = await fetch(`${baseApiUrl}/api/ix-user-service/auth/login?provider=${encodeURIComponent(provider)}`);
      const json = await res.json();
      const loginUrl = json?.data?.loginUrl as string | undefined;
      if (loginUrl) {
        window.location.href = loginUrl;
      } else {
        setError("Failed to initiate SSO. Please try again.");
      }
    } catch (e: any) {
      setError("Failed to initiate SSO. Please try again later.");
    } finally {
      setSsoLoading(null);
    }
  }, [isClient, ssoLoading]);

  // Show loading state until client-side hydration
  if (!isClient) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500 mx-auto mb-4"></div>
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Main Content */}
      <main className="flex flex-col items-center justify-center min-h-[calc(100vh-80px)] px-4 sm:px-6 py-8 sm:py-12">
        {/* Logo and Tagline */}
        <div className="text-center mb-12">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-4 relative inline-block
  after:absolute after:left-0 after:bottom-[-10px] after:h-[2px] after:w-full
  after:bg-gradient-to-r after:from-[rgba(42,42,42,0.1)] after:via-white after:to-[rgba(1,1,1,0.1)]">
            Intuition<span className="bg-gradient-to-r from-[#FF375F] via-[#FF375F] to-[#FF9F0A] bg-clip-text text-transparent">X</span>
          </h1>
          <p className="text-lg sm:text-xl text-white">Become Brilliant.</p>
        </div>

        {/* Sign In Form */}
        <div className="w-full max-w-md">
          <h2 className="text-xl sm:text-2xl font-semi-bold mb-8 text-center">Sign In</h2>
          
          {error && (
            <div className="mb-6 p-4 bg-red-900/20 border border-red-500 rounded-lg">
              <p className="text-red-400 text-sm">{error}</p>
            </div>
          )}
          
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            {/* Email Field */}
            <div>
              <label className="block text-white text-sm font-medium mb-2">
                Enter Email ID
              </label>
              <input
                {...register("email")}
                type="email"
                placeholder="Eg: Micheal@gmail.com"
                className="w-full px-4 py-3 bg-[#131313] border border-[#FFFFFF0D] rounded-lg text-white placeholder-gray-400 focus:outline-none focus:bg-[#111111] focus:border-[#D5D5D575] transition-colors [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#131313]"
              />
              {errors.email && (
                <p className="mt-1 text-red-400 text-sm">{errors.email.message}</p>
              )}
            </div>

            {/* Password Field */}
            <div>
              <label className="block text-white text-sm font-medium mb-2">
                Enter Password
              </label>
              <div className="relative">
                <input
                  {...register("password")}
                  type={showPassword ? "text" : "password"}
                  placeholder="********"
                  className="w-full px-4 py-3 bg-[#131313] border border-[#FFFFFF0D] rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-[#D5D5D575] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
                >
                  {showPassword ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 text-red-400 text-sm">{errors.password.message}</p>
              )}
            </div>

            {/* Forget Password Link */}
            <div className="text-right">
              <a href="/forgot-password" className="text-white hover:text-gray-300 transition-colors text-sm">
                Forget password
              </a>
            </div>

            {/* Sign In Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-[#131313] hover:bg-[#FFFFFF2A] text-white font-medium py-3 rounded-lg transition-colors flex items-center justify-center"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Signing In...
                </>
              ) : (
                "Sign In"
              )}
            </button>

            {/* SSO Providers */}
            <div className="flex items-center justify-center gap-4">
              <div className="group relative w-16 h-16">
                <div
                  className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 group-focus-within:opacity-100 transition-opacity"
                  style={{
                    padding: "2px",
                    background:
                      "linear-gradient(90deg, #0A84FF 0%, #5E5CE6 25%, #BF5AF2 50%, #FF375F 75%, #FF9F0A 94.71%)",
                    WebkitMask:
                      "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
                    WebkitMaskComposite: "xor" as any,
                    maskComposite: "exclude" as any,
                  }}
                >
                  <div className="h-full w-full rounded-[14px] bg-[#131313]" />
                </div>
                <button
                  type="button"
                  onClick={() => handleSso("google")}
                  disabled={Boolean(ssoLoading)}
                  aria-label="Sign in with Google"
                  className="relative w-full h-full rounded-2xl bg-[#131313] hover:bg-[#161616] focus:outline-none grid place-items-center disabled:opacity-60"
                >
                  <img src="/google.svg" alt="Google" width={28} height={28} />
                </button>
              </div>
              <div className="group relative w-16 h-16">
                <div
                  className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 group-focus-within:opacity-100 transition-opacity"
                  style={{
                    padding: "2px",
                    background:
                      "linear-gradient(90deg, #0A84FF 0%, #5E5CE6 25%, #BF5AF2 50%, #FF375F 75%, #FF9F0A 94.71%)",
                    WebkitMask:
                      "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
                    WebkitMaskComposite: "xor" as any,
                    maskComposite: "exclude" as any,
                  }}
                >
                  <div className="h-full w-full rounded-[14px] bg-[#131313]" />
                </div>
                <button
                  type="button"
                  onClick={() => handleSso("facebook")}
                  disabled={Boolean(ssoLoading)}
                  aria-label="Sign in with Facebook"
                  className="relative w-full h-full rounded-2xl bg-[#131313] hover:bg-[#161616] focus:outline-none grid place-items-center disabled:opacity-60"
                >
                  <img src="/fb.svg" alt="Facebook" width={28} height={28} />
                </button>
              </div>
            </div>

            {/* Guest Sign-in */}
            <button
              type="button"
              onClick={handleGuestSignIn}
              disabled={guestLoading}
              className="w-full bg-transparent border border-[#FFFFFF0D] hover:bg-[#FFFFFF0A] text-white font-medium py-3 rounded-lg transition-colors flex items-center justify-center"
              aria-label="Sign in as guest user"
            >
              {guestLoading ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Signing in as Guest...
                </>
              ) : (
                "Sign in as Guest"
              )}
            </button>

            {/* New User Section */}
            <div className="text-center">
              <span className="text-white text-sm">Are you an new user? </span>
              <a href="/signup" className="text-orange-500 font-bold hover:text-orange-400 transition-colors text-sm">
                Sign Up Here
              </a>
            </div>

            {/* Legal Links */}
            <div className="text-center text-sm text-gray-400">
              By continuing, you agree to our{" "}
              <a href="https://intuitionx.ai/terms/" target="_blank" rel="noopener noreferrer" className="text-red-500 hover:text-red-400 transition-colors">Terms of Service</a>
              {" "}and{" "}
              <a href="https://intuitionx.ai/terms/" target="_blank" rel="noopener noreferrer" className="text-red-500 hover:text-red-400 transition-colors">Privacy Policy</a>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}

export default withPublicRoute(Home);