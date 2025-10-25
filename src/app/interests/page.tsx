"use client";

import { useMemo, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import axios from "axios";
import { useRouter } from "next/navigation";
import { withPublicRoute } from "@/lib/withAuth";

type Interest = {
  interestsId: string;
  interestName: string;
  color?: string;
  focusedImage?: string;
  unfocusedImage?: string;
};

type Group = {
  interestgroupId: string;
  interestGroupName: string;
  interests: Interest[];
};

function InterestsPage() {
  const router = useRouter();
  const baseApiUrl = process.env.NEXT_PUBLIC_BASE_API;
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const { data, isLoading, isError } = useQuery({
    queryKey: ["interest-groups"],
    queryFn: async () => {
      if (!baseApiUrl) throw new Error("API URL not configured");
      const res = await axios.get(`${baseApiUrl}/api/ix-user-service/users/interest-groups/detail`);
      return res.data?.data?.data as Group[];
    },
  });

  const { mutate: updateInterests, isPending: isUpdating } = useMutation({
    mutationFn: async (interests: string[]) => {
      if (!baseApiUrl) throw new Error("API URL not configured");
      const userData = typeof window !== "undefined" ? localStorage.getItem("user") : null;
      const parsedUser = userData ? JSON.parse(userData) : null;
      const userId = parsedUser?.userId;
      
      if (!userId) {
        throw new Error("User not found. Please login again.");
      }

      const token = typeof window !== "undefined" ? localStorage.getItem("accessToken") : null;
      
      return await axios.patch(`${baseApiUrl}/api/ix-user-service/users/${userId}`, 
        { interests }, 
        {
          headers: { 
            "Content-Type": "application/json", 
            ...(token ? { Authorization: `Bearer ${token}` } : {}) 
          },
        }
      );
    },
    onSuccess: () => {
      try { 
        sessionStorage.removeItem("selectedInterests"); 
      } catch {}
      router.push("/companion");
    },
    onError: (error) => {
      console.error("Failed to update interests:", error);
    },
  });

  const filtered = useMemo(() => {
    if (!data) return [] as Group[];
    const q = query.trim().toLowerCase();
    if (!q) return data;
    return data
      .map((g) => ({
        ...g,
        interests: g.interests.filter((i) => i.interestName.toLowerCase().includes(q)),
      }))
      .filter((g) => g.interests.length > 0);
  }, [data, query]);

  // Map API color strings to gradient and base color
  const lightenHex = (hex: string, pct: number) => {
    try {
      const h = hex.replace('#','');
      const r = parseInt(h.substring(0,2),16);
      const g = parseInt(h.substring(2,4),16);
      const b = parseInt(h.substring(4,6),16);
      const lr = Math.min(255, Math.round(r + (255 - r) * pct));
      const lg = Math.min(255, Math.round(g + (255 - g) * pct));
      const lb = Math.min(255, Math.round(b + (255 - b) * pct));
      const toHex = (n:number)=> n.toString(16).padStart(2,'0');
      return `#${toHex(lr)}${toHex(lg)}${toHex(lb)}`;
    } catch { return hex; }
  };

  const colorMap = (color?: string): { gradient: string; base: string; baseAlpha: string; bgSoft: string } => {
    const key = (color || "").toLowerCase();
    switch (key) {
      case "red":
        { const base = lightenHex("#FF3B30", 0.18); return { gradient: "linear-gradient(90deg,#FF375F 0%,#FF2D55 100%)", base, baseAlpha: `${base}55`, bgSoft: `${base}33` }; }
      case "blue":
        { const base = lightenHex("#0A84FF", 0.18); return { gradient: "linear-gradient(90deg,#0A84FF 0%,#5E5CE6 100%)", base, baseAlpha: `${base}55`, bgSoft: `${base}33` }; }
      case "yellow":
        { const base = lightenHex("#FFD60A", 0.18); return { gradient: "linear-gradient(90deg,#FFD60A 0%,#FF9F0A 100%)", base, baseAlpha: `${base}55`, bgSoft: `${base}33` }; }
      case "green":
      case "light-green":
        { const base = lightenHex("#34C759", 0.18); return { gradient: "linear-gradient(90deg,#30D158 0%,#34C759 100%)", base, baseAlpha: `${base}55`, bgSoft: `${base}33` }; }
      case "maroon":
        { const base = lightenHex("#D83A56", 0.18); return { gradient: "linear-gradient(90deg,#D83A56 0%,#FF375F 100%)", base, baseAlpha: `${base}55`, bgSoft: `${base}33` }; }
      case "pink":
        { const base = lightenHex("#FF2D55", 0.18); return { gradient: "linear-gradient(90deg,#FF2D55 0%,#FF375F 100%)", base, baseAlpha: `${base}55`, bgSoft: `${base}33` }; }
      case "grey":
      case "gray":
      case "dark-grey":
        { const base = lightenHex("#8E8E93", 0.18); return { gradient: "linear-gradient(90deg,#8E8E93 0%,#636366 100%)", base, baseAlpha: `${base}55`, bgSoft: `${base}33` }; }
      case "light-grey":
        { const base = lightenHex("#AEAEB2", 0.18); return { gradient: "linear-gradient(90deg,#AEAEB2 0%,#C7C7CC 100%)", base, baseAlpha: `${base}55`, bgSoft: `${base}33` }; }
      case "orange":
        { const base = lightenHex("#FF9F0A", 0.18); return { gradient: "linear-gradient(90deg,#FF9F0A 0%,#FF375F 100%)", base, baseAlpha: `${base}55`, bgSoft: `${base}33` }; }
      default:
        { const base = lightenHex("#8EC5FC", 0.18); return { gradient: "linear-gradient(90deg,#8EC5FC 0%,#E0C3FC 50%,#484DA7 100%)", base, baseAlpha: `${base}55`, bgSoft: `${base}33` }; }
    }
  };

  // Hover-only gradient border button
  const HoverGradientButton: React.FC<{
    onClick?: () => void;
    disabled?: boolean;
    children: React.ReactNode;
  }> = ({ onClick, disabled, children }) => {
    const [hover, setHover] = useState(false);
    const base: React.CSSProperties = { border: "1px solid #FFFFFF1A", backgroundColor: "#131313" };
    const hoverStyle: React.CSSProperties = {
      border: "1px solid transparent",
      backgroundImage:
        "linear-gradient(#131313,#131313), linear-gradient(90deg, #0A84FF 0%, #5E5CE6 25%, #BF5AF2 50%, #FF375F 75%, #FF9F0A 94.71%)",
      backgroundOrigin: "border-box",
      backgroundClip: "padding-box, border-box",
    };
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        className="px-6 py-3 rounded-lg text-white disabled:opacity-50"
        style={hover ? hoverStyle : base}
      >
        {children}
      </button>
    );
  };

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const handleContinue = () => {
    const interestsArray = Array.from(selected);
    updateInterests(interestsArray);
  };

  return (
    <main className="min-h-[calc(100vh-80px)] px-6 py-10 text-white">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center gap-2 mb-6">
          <span className="inline-flex w-8 h-8 items-center justify-center rounded-lg bg-[#131313]">〈</span>
          <div>
            <h1 className="text-lg font-semibold">What Are Your Core Interests?</h1>
            <p className="text-white/70 text-sm">Please select two or more to learn more</p>
          </div>
        </div>

        <div className="mb-8">
          <div className="relative">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search for interests"
              className="w-full max-w-md px-4 py-3 bg-[#131313] border border-[#FFFFFF1A] rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-[#D5D5D575]"
            />
          </div>
        </div>

        {isLoading && <p className="text-white/70">Loading interests…</p>}
        {isError && <p className="text-red-400">Failed to load interests</p>}

        {filtered?.map((group) => (
          <section key={group.interestgroupId} className="mb-8">
            <h2 className="mb-4 text-white/90">{group.interestGroupName}</h2>
            <div className="flex flex-wrap gap-3">
              {group.interests.map((it) => {
                const isSelected = selected.has(it.interestsId);
                  const { gradient, base, baseAlpha, bgSoft } = colorMap(it.color);
                return (
                  <button
                    key={it.interestsId}
                    type="button"
                    onClick={() => toggle(it.interestsId)}
                      className={`group flex items-center gap-2 rounded-2xl px-3 py-2 text-sm ${isSelected ? "shadow-[0_0_0_1px_rgba(255,255,255,0.6)]" : ""}`}
                      style={isSelected ? {
                        border: "1.5px solid transparent",
                        backgroundImage: `linear-gradient(90deg, rgba(0,0,0,0.75) 0%, ${bgSoft} 100%), ${gradient}`,
                        backgroundOrigin: "border-box",
                        backgroundClip: "padding-box, border-box",
                        color: "#FFFFFF",
                      } : {
                        border: `1.5px solid ${baseAlpha}`,
                        backgroundImage: `linear-gradient(90deg, rgba(0,0,0,0.75) 0%, ${bgSoft} 100%)`,
                        color: base,
                      }}
                  >
                    {/* placeholder icon slot; tint to base color; will auto-fit .ico later */}
                    <div className="w-4 h-4 rounded-sm overflow-hidden" style={{ backgroundColor: isSelected ? "#FFFFFF" : base }} aria-hidden />
                    <span className="text-inherit">{it.interestName}</span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}

        <div className="mt-8 flex gap-3">
          <HoverGradientButton onClick={() => router.back()}>Back</HoverGradientButton>
          <HoverGradientButton onClick={handleContinue} disabled={selected.size < 2 || isUpdating}>
            {isUpdating ? "Saving..." : "Continue"}
          </HoverGradientButton>
        </div>
      </div>
    </main>
  );
}

export default withPublicRoute(InterestsPage);


