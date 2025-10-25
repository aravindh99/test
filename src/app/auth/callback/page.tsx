"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { setAuthData } from "@/lib/auth";
import { withPublicRoute } from "@/lib/withAuth";

function Callback() {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const code = params.get("code");
    const run = async () => {
      try {
        const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;
        if (!baseApiUrl) {
          setError("API URL not configured. Please check environment variables.");
          return;
        }
        const res = await fetch(
          `${baseApiUrl}/api/ix-user-service/auth/cognito/callback?code=${encodeURIComponent(code || "")}`
        );
        const json = await res.json();
        const { tokens, user } = json?.data || {};
        if (tokens && user) {
          setAuthData(tokens, user);
          router.replace("/home");
        } else {
          setError("Invalid callback response");
        }
      } catch (e) {
        setError("Authentication failed");
      }
    };
    if (code) run();
  }, [params, router]);

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center">
      {error ? <p>{error}</p> : <p>Signing you in…</p>}
    </div>
  );
}

export default withPublicRoute(Callback);


