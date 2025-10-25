"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bell, User, Check, LogOut } from "lucide-react";
import PaymentStatus from "./components/PaymentStatus";
import SubscriptionPlans from "./components/SubscriptionPlans";
import { clearAllAuthData } from "@/lib/auth";

interface User {
  _id: string;
  email: string;
  name: string;
  isEmailVerified: boolean;
  userId: string;
  availableAiTokens: number;
  companion: string;
  gender: string;
  stripeCustomerId: string;
}

interface UserSubscriptionsResponse {
  data: {
    statusCode: number;
    message: string;
    data: Array<{
      id: string;
      object: string;
      status: string;
      plan: {
        id: string;
        object: string;
        active: boolean;
        amount: number;
        amount_decimal: string;
        billing_scheme: string;
        created: number;
        currency: string;
        interval: string;
        interval_count: number;
        product: string;
      };
      items: {
        data: Array<{
          price: {
            id: string;
            unit_amount: number;
          };
        }>;
      };
      current_period_end: number;
      current_period_start: number;
    }>;
  };
  status: number;
  errors: null;
}

function SubscriptionPage() {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [paymentStatus, setPaymentStatus] = useState<{
    success: boolean | null;
    priceId: string | null;
    sessionId: string | null;
    verifying: boolean;
    verificationMessage: string | null;
  }>({ success: null, priceId: null, sessionId: null, verifying: false, verificationMessage: null });
  const [isClient, setIsClient] = useState(false);
  
  const router = useRouter();
  const searchParams = useSearchParams();
  const hasProcessedRef = useRef(false);

  // Get user data (AuthBlocker already handles authentication)
  const checkAuth = useCallback(() => {
    try {
      const userData = localStorage.getItem("user");
      if (userData) {
        const parsedUser = JSON.parse(userData);
        setUser(parsedUser);
      }
    } catch (error) {
      console.error("Error parsing user data:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    setIsClient(true);
    
    // Get user data immediately on client side
    if (typeof window !== 'undefined') {
      checkAuth();
    }

    // Listen for auth state changes
    const handleAuthStateChange = () => {
      checkAuth();
    };

    window.addEventListener("authStateChanged", handleAuthStateChange);
    
    return () => {
      window.removeEventListener("authStateChanged", handleAuthStateChange);
    };
  }, [checkAuth]);

  // Parse query parameters ONCE and verify payment status with backend (idempotent)
  useEffect(() => {
    if (!isClient || !user?.userId) return;
    if (hasProcessedRef.current) return;

    const successParam = searchParams.get("success");
    const priceIdParam = searchParams.get("price_id");
    const sessionIdParam = searchParams.get("session_id");

    // If user opened /subscription directly, do nothing
    if (successParam === null) return;

    hasProcessedRef.current = true;
    sessionStorage.setItem(
      "ix_last_checkout",
      JSON.stringify({ sessionId: sessionIdParam, priceId: priceIdParam, ts: Date.now() })
    );

    // Clean URL immediately to avoid second run with null params
    router.replace("/subscription", { scroll: false });

    console.log("Payment verification - success:", successParam, "priceId:", priceIdParam, "sessionId:", sessionIdParam, "user:", user);

    setPaymentStatus({
      success: null,
      priceId: priceIdParam,
      sessionId: sessionIdParam,
      verifying: true,
      verificationMessage: "Verifying payment status with backend...",
    });

    const verify = async () => {
      if (successParam !== "true") {
        setPaymentStatus({
          success: false,
          priceId: priceIdParam,
          sessionId: sessionIdParam,
          verifying: false,
          verificationMessage: "Payment was cancelled. Your subscription was not activated.",
        });
        sessionStorage.removeItem("ix_last_checkout");
        return;
      }

      // Short wait for webhook processing if needed
      await new Promise((r) => setTimeout(r, 1500));

      const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;
      if (!baseApiUrl) {
        setPaymentStatus({
          success: false,
          priceId: priceIdParam,
          sessionId: sessionIdParam,
          verifying: false,
          verificationMessage: "API URL not configured. Please check environment variables.",
        });
        sessionStorage.removeItem("ix_last_checkout");
        return;
      }

      try {
        const response = await fetch(`${baseApiUrl}/api/ix-payment-service/subscriptions/user/${user.userId}`);
        const data = await response.json();

        console.log("Subscription verification response:", data);
        console.log("Response status:", response.status);
        console.log("Looking for priceId:", priceIdParam);

        if (response.ok && data.statusCode === 200 && Array.isArray(data.data)) {
          const subscriptions = data.data;
          console.log("Found subscriptions:", subscriptions);

          const hasMatchingSubscription = subscriptions.some((sub: any) => {
            const planId = sub.plan?.id;
            const priceIdFromItems = sub.items?.data?.[0]?.price?.id;
            const isActive = sub.status === "active" || sub.status === "trialing" || sub.status === "incomplete";

            console.log("Checking subscription:", {
              planId,
              priceIdFromItems,
              status: sub.status,
              isActive,
              matchesPlan: planId === priceIdParam,
              matchesPrice: priceIdFromItems === priceIdParam,
              targetPriceId: priceIdParam,
            });

            return (planId === priceIdParam || priceIdFromItems === priceIdParam) && isActive;
          });

          if (hasMatchingSubscription) {
            const subscription = subscriptions.find((sub: any) => {
              const planId = sub.plan?.id;
              const priceIdFromItems = sub.items?.data?.[0]?.price?.id;
              return planId === priceIdParam || priceIdFromItems === priceIdParam;
            });

            const statusMessage = subscription?.status === "incomplete"
              ? "Payment is being processed. Your subscription will be activated shortly."
              : "Your subscription has been successfully activated!";

            console.log("Subscription found and verified:", subscription);

            setPaymentStatus({
              success: true,
              priceId: priceIdParam,
              sessionId: sessionIdParam,
              verifying: false,
              verificationMessage: statusMessage,
            });
          } else {
            console.log("No matching subscription found for priceId:", priceIdParam);
            setPaymentStatus({
              success: false,
              priceId: priceIdParam,
              sessionId: sessionIdParam,
              verifying: false,
              verificationMessage: "Payment was processed, but subscription not found in backend. Please contact support.",
            });
          }
        } else {
          console.error("Backend API error:", data);
          setPaymentStatus({
            success: false,
            priceId: priceIdParam,
            sessionId: sessionIdParam,
            verifying: false,
            verificationMessage: `Failed to verify subscription status. ${data.message || 'Please check your subscriptions or contact support.'}`,
          });
        }
      } catch (error) {
        console.error("Error verifying payment status:", error);
        setPaymentStatus({
          success: false,
          priceId: priceIdParam,
          sessionId: sessionIdParam,
          verifying: false,
          verificationMessage: "Error verifying payment status. Please refresh the page or contact support.",
        });
      } finally {
        sessionStorage.removeItem("ix_last_checkout");
      }
    };

    verify();
  }, [isClient, user?.userId, router]);

  const handleLogout = useCallback(() => {
    clearAllAuthData();
    router.replace("/");
  }, [router]);

  const handlePaymentStatusClose = () => {
    setPaymentStatus({ success: null, priceId: null, sessionId: null, verifying: false, verificationMessage: null });
  };

  // Show loading state until client-side hydration
  if (!isClient || isLoading) {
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
      <main className="flex flex-col items-center justify-center min-h-[calc(100vh-80px)] px-6 py-12">
        {/* Payment Status Notification */}
        <PaymentStatus
          success={paymentStatus.success}
          priceId={paymentStatus.priceId}
          sessionId={paymentStatus.sessionId}
          verifying={paymentStatus.verifying}
          verificationMessage={paymentStatus.verificationMessage}
          onClose={handlePaymentStatusClose}
        />

        {/* Title Section */}
        <div className="text-center mb-16">
          <h1 className="text-4xl font-semi-bold mb-4">Pricing</h1>
          <p className="text-xl text-white">Subscribe now to make your learning futuristic and advance</p>
        </div>

        {/* Subscription Plans */}
        <div className="w-full max-w-6xl">
          <SubscriptionPlans user={user} />
        </div>
      </main>
    </div>
  );
}

export default SubscriptionPage;