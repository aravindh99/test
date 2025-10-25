"use client";

import { useState, useCallback, useMemo } from "react";
import { Check } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import axios from "axios";
import { getBaseApiUrl } from "@/lib/utils";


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

interface Price {
  id: string;
  object: string;
  active: boolean;
  billing_scheme: string;
  created: number;
  currency: string;
  custom_unit_amount: null;
  livemode: boolean;
  lookup_key: null;
  metadata: Record<string, any>;
  nickname: null;
  product: string;
  recurring: {
    interval: string;
    interval_count: number;
    meter: null;
    trial_period_days: null;
    usage_type: string;
  };
  tax_behavior: string;
  tiers_mode: null;
  transform_quantity: null;
  type: string;
  unit_amount: number;
  unit_amount_decimal: string;
}

interface PricesResponse {
  statusCode: number;
  timestamp: string;
  method: string;
  path: string;
  message: string;
  data: {
    prices: Price[];
  };
}

interface Subscription {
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
}

interface UserSubscriptionsResponse {
  statusCode: number;
  message: string;
  data: Subscription[];
}

interface SubscriptionPlansProps {
  user: User | null;
}

export default function SubscriptionPlans({ user }: SubscriptionPlansProps) {
  const [isCreatingCheckout, setIsCreatingCheckout] = useState<string | null>(null);

  // Fetch subscription prices with React Query
  const {
    data: subscriptionPrices = [],
    isLoading: isLoadingPrices,
    error: pricesError
  } = useQuery({
    queryKey: ['prices'],
    queryFn: async () => {
      const baseApiUrl = getBaseApiUrl();
      const response = await axios.get(`${baseApiUrl}/api/ix-payment-service/subscriptions/prices`);
      const data: PricesResponse = response.data;
      return (data.data.prices || []).slice().sort((a, b) => a.unit_amount - b.unit_amount);
    },
    staleTime: 60 * 60 * 1000, // 1 hour
  });

  // Fetch user subscriptions with React Query
  const {
    data: userSubscriptions = [],
    error: subscriptionsError
  } = useQuery({
    queryKey: ['subscription', user?.userId],
    queryFn: async () => {
      if (!user?.userId) return [];
      const baseApiUrl = getBaseApiUrl();
      const response = await fetch(`${baseApiUrl}/api/ix-payment-service/subscriptions/user/${user.userId}`);
      const data = await response.json();
      if (data.statusCode === 200 && data.data) {
        return data.data as Subscription[];
      }
      throw new Error(data.message || "Failed to fetch user subscriptions");
    },
    enabled: !!user?.userId,
    staleTime: 5 * 60 * 1000,
  });

  // Create checkout session mutation
  const createCheckoutMutation = useMutation({
    mutationFn: async (priceId: string) => {
      if (!user?.userId) {
        throw new Error("User ID not found. Please log in again.");
      }

      const baseApiUrl = getBaseApiUrl();

      const cloudFrontUrl = process.env.NEXT_PUBLIC_CLOUDFRONT_URL || "https://d1t9u74omuyxg6.cloudfront.net";
      const successUrl = `${cloudFrontUrl}/subscription?success=true&price_id=${priceId}`;
      const cancelUrl = `${cloudFrontUrl}/subscription?success=false&price_id=${priceId}`;

      const response = await fetch(`${baseApiUrl}/api/ix-payment-service/subscriptions/checkout-session`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: user.userId,
          priceId: priceId,
          successUrl,
          cancelUrl,
        }),
      });

      const data = await response.json();

      if ((data.statusCode === 201 || data.statusCode === 200) && data.data?.url) {
        return data.data.url;
      } else {
        throw new Error(data.error || data.message || "Failed to create checkout session");
      }
    },
    onSuccess: (url) => {
      window.location.href = url;
    },
    onError: (error) => {
      console.error("Checkout Error:", error.message);
    },
  });

  const createCheckoutSession = useCallback((priceId: string) => {
    setIsCreatingCheckout(priceId);
    createCheckoutMutation.mutate(priceId, {
      onSettled: () => {
        setIsCreatingCheckout(null);
      }
    });
  }, [createCheckoutMutation]);

  const formatPrice = useCallback((unitAmount: number, currency: string) => {
    return new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency: currency.toUpperCase(),
    }).format(unitAmount / 100);
  }, []);

  const getPlanName = useCallback((index: number) => {
    const planNames = ["Scholar", "Pathfinder", "Legend"];
    return planNames[index] || `Plan ${index + 1}`;
  }, []);

  const getPlanDescription = useCallback((index: number) => {
    const descriptions = [
      "Master Your Curriculum",
      "Go Beyond the Curriculum & Connect", 
      "Gain Access & Advice From The Founders, And Help Shape the Future of IntuitionX"
    ];
    return descriptions[index] || "Premium Features";
  }, []);

  const getPlanFeatures = useCallback((index: number) => {
    const features = [
      [
        "Core AI Tutors: Full access to the 3 AI companions up to 10,000 credits",
        "Conversation History & Session Notes: Unlimited saved sessions",
        "Daily Wisdom Drops: Daily insights and prompts",
        "Document Upload & Analysis: Limited to 10 documents per month",
        "StudyBuddys: Up to 10 sessions per month",
        "Impact Hub: Track the lives you are improving via education"
      ],
      [
        "Everything in Scholar, PLUS:",
        "Core AI Tutors: Full access to the AI companions up to 100,000 credits",
        "Unlimited Document Uploads: The primary functional upgrade",
        "Unlimited Study Buddy Sessions",
        "Advanced Analytics: Access to 'Essay Forensics' or 'Argument Mapper'",
        "Community Access: Full access to the exclusive member forums/Discord channels"
      ],
      [
        "Everything in Pathfinder, PLUS:",
        "Core AI Tutors: Full access to the AI companions up to 1,000,000 credits",
        "Beta Access: Be the first to test new, groundbreaking features",
        "Direct Influence: A seat on 'The Legends Council - Monthly Discussion'",
        "Quarterly one-to-one video call with the CEO or CTO",
        "Premium Support: Priority, expedited support queue",
        "Prioritized traffic and no peak hour limits"
      ]
    ];
    return features[index] || ["All features"];
  }, []);

  const isSubscribedToPlan = useCallback((priceId: string): boolean => {
    return userSubscriptions.some(
      (sub: Subscription) => {
        // Check both the plan.id and items.data[0].price.id to match the API response structure
        const planId = sub.plan?.id;
        const priceIdFromItems = sub.items?.data?.[0]?.price?.id;
        const isActive = sub.status === "active" || sub.status === "trialing" || sub.status === "incomplete";
        
        return (planId === priceId || priceIdFromItems === priceId) && isActive;
      }
    );
  }, [userSubscriptions]);

  const shouldDisablePlan = useCallback((price: Price): boolean => {
    if (isSubscribedToPlan(price.id)) return false;
    
    const activeSubscriptions = userSubscriptions.filter(
      (sub: Subscription) => sub.status === "active" || sub.status === "trialing" || sub.status === "incomplete"
    );
    
    if (activeSubscriptions.length === 0) return false;
    
    const currentAmount = Math.max(...activeSubscriptions.map((sub: Subscription) => {
      // Get amount from plan or from items.data[0].price.unit_amount
      return sub.plan?.amount || sub.items?.data?.[0]?.price?.unit_amount || 0;
    }));
    
    // Only disable if trying to downgrade (lower or equal amount)
    // Allow upgrades (higher amount)
    return price.unit_amount <= currentAmount;
  }, [userSubscriptions, isSubscribedToPlan]);

  const getPlanStatus = useCallback((price: Price) => {
    if (isSubscribedToPlan(price.id)) {
      return { type: 'subscribed', message: 'Subscribed' };
    }
    
    if (shouldDisablePlan(price)) {
      return { type: 'disabled', message: 'Downgrade not allowed' };
    }
    
    // Check if this is an upgrade
    const activeSubscriptions = userSubscriptions.filter(
      (sub: Subscription) => sub.status === "active" || sub.status === "trialing" || sub.status === "incomplete"
    );
    
    if (activeSubscriptions.length > 0) {
      const currentAmount = Math.max(...activeSubscriptions.map((sub: Subscription) => {
        return sub.plan?.amount || sub.items?.data?.[0]?.price?.unit_amount || 0;
      }));
      
      if (price.unit_amount > currentAmount) {
        return { type: 'upgrade', message: 'Upgrade Plan' };
      }
    }
    
    return { type: 'available', message: 'Subscribe' };
  }, [userSubscriptions, isSubscribedToPlan, shouldDisablePlan]);

  const hasAnyActiveSubscription = useMemo(() => {
    return userSubscriptions.some((sub: Subscription) => sub.status === "active" || sub.status === "trialing" || sub.status === "incomplete");
  }, [userSubscriptions]);

  if (isLoadingPrices) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500"></div>
        <span className="ml-3 text-white">Loading subscription plans...</span>
      </div>
    );
  }

  if (pricesError) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="text-center">
          <div className="text-red-400 text-lg mb-2">Failed to load subscription plans</div>
          <div className="text-gray-400 text-sm">{pricesError.message}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
      {subscriptionPrices.map((price, index) => (
        <div key={price.id} className="relative group">
          {!hasAnyActiveSubscription && index === 0 && (
            <div className="absolute top-4 right-4 z-10">
              <span className="inline-block px-3 py-1 text-s text-white font-semibold rounded-full bg-gradient-to-r from-[#fffff] via-[#323d35] to-[#789680]">
                Recommended
              </span>
            </div>
          )}
          <div className="bg-[linear-gradient(148.23deg,rgba(210,181,220,0.175)_3.12%,rgba(183,43,234,0.05)_29.25%,rgba(183,43,234,0.025)_49.35%,rgba(48,90,217,0.025)_71.61%,rgba(48,90,217,0.05)_94.56%,rgba(75,115,236,0.175)_128.29%)] p-6 rounded-xl shadow-md h-full flex flex-col">
            <h3 className="text-2xl font-bold mb-2 text-white">{getPlanName(index)}</h3>
            <p className="text-gray-400 text-sm mb-6">{getPlanDescription(index)}</p>
            <div className="text-4xl font-semi-bold mb-8 text-white">
              {formatPrice(price.unit_amount, price.currency)} 
              <span className="text-lg text-gray-400 font-normal">/ {price.recurring.interval}</span>
            </div>
            <ul className="space-y-4 mb-8 flex-grow">
              {getPlanFeatures(index).map((feature, featureIndex) => (
                <li key={featureIndex} className="flex items-start text-white">
                  <Check className="w-5 h-5 text-white mr-3 flex-shrink-0 mt-0.5" />
                  <span className="text-sm leading-relaxed">
                    {feature}
                  </span>
                </li>
              ))}
            </ul>
                        
            
            <div className="w-full p-[1px] hover:p-[2px] rounded-[12px] bg-[linear-gradient(90deg,rgba(142,197,252,0.5)_0%,rgba(224,195,252,0.5)_50%,rgba(72,77,167,0.5)_100%)]">
              <button 
                onClick={() => {
                  const status = getPlanStatus(price);
                  if (status.type === 'available' || status.type === 'upgrade') {
                    createCheckoutSession(price.id);
                  }
                }}
                disabled={isCreatingCheckout === price.id || getPlanStatus(price).type === 'disabled'}
                className={`w-full px-4 py-4 rounded-[12px] bg-[#131313] text-sm font-medium transition-colors disabled:cursor-not-allowed ${
                  getPlanStatus(price).type === 'subscribed'
                    ? "text-green-400 hover:bg-[#131313]" 
                    : getPlanStatus(price).type === 'disabled'
                    ? "text-red-400 hover:bg-[#131313] opacity-50"
                    : getPlanStatus(price).type === 'upgrade'
                    ? "text-blue-400 hover:bg-[#1B1B1F]"
                    : "text-white hover:bg-[#1B1B1F] disabled:opacity-50"
                }`}
              >
                {isCreatingCheckout === price.id ? (
                  <div className="flex items-center justify-center">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Processing...
                  </div>
                ) : (
                  <div className="flex items-center justify-center">
                    {getPlanStatus(price).type === 'subscribed' && <Check className="w-4 h-4 mr-2" />}
                    {getPlanStatus(price).message}
                  </div>
                )}
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}