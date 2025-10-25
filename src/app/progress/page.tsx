"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import Image from "next/image";
import { getBaseApiUrl, getCurrentUser } from "@/lib/utils";

type TrendingItem = {
  interest: string;
  interestsId: string | null;
  [key: string]: any;
};

type UserSubjectItem = {
  interest: string;
  interestsId: string | null;
  interestS3Filename?: string | null;
  [key: string]: any;
};

const Card: React.FC<{
  title: string;
  imageUrl?: string | null;
}> = ({ title, imageUrl }) => {
  return (
    <div className="w-[200px] select-none">
      <div className="w-[200px] h-[140px] rounded-2xl overflow-hidden bg-[#FFFFFF0F] border border-[#FFFFFF1A]">
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt={title} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-[#0f172a]" />
        )}
      </div>
      <div className="mt-3 text-white/90 text-sm">{title}</div>
    </div>
  );
};

function ProgressPage() {
  const baseApiUrl = getBaseApiUrl();
  const [period, setPeriod] = useState<"WEEKLY" | "MONTHLY">("MONTHLY");

  const { data: trendingRes } = useQuery({
    queryKey: ["progress-trending"],
    queryFn: async () => {
      if (!baseApiUrl) throw new Error("API URL not configured");
      const res = await axios.get(
        `${baseApiUrl}/api/ix-user-service/user-interests/analytics/global-interests-ranked`
      );
      return res.data?.data?.results as TrendingItem[];
    },
    enabled: Boolean(baseApiUrl),
  });

  const currentUserId = (getCurrentUser()?.userId as string | undefined);

  const { data: userSubjectsRes } = useQuery({
    queryKey: ["progress-user-subjects", currentUserId],
    queryFn: async () => {
      if (!baseApiUrl) throw new Error("API URL not configured");
      const userId = currentUserId!;
      const res = await axios.get(
        `${baseApiUrl}/api/ix-user-service/user-interests/paginated`,
        { params: { userId, context: "USER" } }
      );
      return (res.data?.data?.items || []) as UserSubjectItem[];
    },
    enabled: Boolean(baseApiUrl && currentUserId),
    staleTime: 10 * 60 * 1000,
  });

  const trending = useMemo(() => (trendingRes ? trendingRes : []), [trendingRes]);
  const yourSubjects = useMemo(() => (userSubjectsRes ? userSubjectsRes : []), [userSubjectsRes]);

  // User analytics (right chart)
  const { data: analytics } = useQuery({
    queryKey: ["progress-analytics", period, currentUserId],
    queryFn: async () => {
      if (!baseApiUrl) throw new Error("API URL not configured");
      const userId = currentUserId!;
      const res = await axios.get(
        `${baseApiUrl}/api/ix-user-service/user-interests/analytics/user-timeline/top-breakdown`,
        { params: { period, userId } }
      );
      return res.data?.data as {
        topInterests: Array<{ interest: string; color: string }>;
        monthlyBreakdownForTopInterests?: Array<{
          month: string; // YYYY-MM
          interests: Array<{ interest: string; count: number; color: string }>;
        }>;
        dailyBreakdownForTopInterests?: Array<{
          date: string; // YYYY-MM-DD
          dayOfWeek: string;
          interests: Array<{ interest: string; count: number; color: string }>;
        }>;
      };
    },
    enabled: Boolean(baseApiUrl && currentUserId),
    staleTime: 10 * 60 * 1000,
  });

  const colorMap: Record<string, string> = {
    blue: "#6B7280",
    yellow: "#F2C94C",
    red: "#EB5757",
    green: "#27AE60",
    purple: "#9B51E0",
  };

  // Helper function to get color from API response
  const getColor = (color: string | null | undefined): string => {
    if (!color) return "#999";
    // If it's already a hex color, use it directly
    if (color.startsWith("#")) return color;
    // Otherwise use the color map
    return colorMap[color] || "#999";
  };

  return (
    <main className="px-8 pb-12 text-white">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] gap-12 mt-10 max-w-full">
        {/* Left - Lists */}
        <section>
          <h1 className="text-[40px] leading-tight font-semibold mb-10">Progress Overview</h1>

          {/* Trending Subjects */}
          {trending.length > 0 && (
            <div className="mb-10">
              <h2 className="text-lg text-white/90 mb-5">Trending Subjects</h2>
              <div className="h-[180px] overflow-y-auto overflow-x-hidden thin-dark-scrollbar">
                <div className="grid grid-cols-3 gap-6">
                  {trending.map((t) => (
                    <Card key={`${t.interest}-${t.interestsId}`} title={t.interest} imageUrl={t["progress-image"] as string | undefined} />
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Your Subjects */}
          {yourSubjects.length > 0 && (
            <div>
              <h2 className="text-lg text-white/90 mb-5">Your Subjects</h2>
              <div className="h-[180px] overflow-y-auto overflow-x-hidden thin-dark-scrollbar">
                <div className="grid grid-cols-3 gap-6">
                  {yourSubjects.map((i) => (
                    <Card key={`${i.interest}-${i.interestsId}`} title={i.interest} imageUrl={i.interestS3Filename} />
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Right - Analytics Card */}
        <section className="overflow-hidden">
          {analytics && (
            <div className="bg-[#0c0c0c] rounded-3xl border border-[#FFFFFF14] p-8 min-h-[520px] overflow-hidden">
              <div className="flex items-center justify-between mb-8">
                <h3 className="text-2xl font-semibold">What you have been studying</h3>
                <div className="relative">
                  <select
                    value={period}
                    onChange={(e) => setPeriod(e.target.value as "WEEKLY" | "MONTHLY")}
                    className="appearance-none px-4 py-2 pr-8 rounded-xl bg-black border border-white/20 text-white cursor-pointer focus:outline-none focus:border-white/40"
                  >
                    <option value="WEEKLY" className="bg-black text-white">Weekly</option>
                    <option value="MONTHLY" className="bg-black text-white">Monthly</option>
                  </select>
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 opacity-70 text-white">▾</span>
                </div>
              </div>

              {/* Legend from chart data */}
              <div className="flex items-center gap-6 mb-8">
                {(() => {
                  const breakdown = period === "WEEKLY"
                    ? (analytics?.dailyBreakdownForTopInterests || [])
                    : (analytics?.monthlyBreakdownForTopInterests || []);
                  
                  // Get unique interests with their colors from the breakdown data
                  const interestMap = new Map();
                  breakdown.forEach((item: any) => {
                    item.interests.forEach((interest: any) => {
                      if (interest.count > 0) {
                        interestMap.set(interest.interest, {
                          interest: interest.interest,
                          color: interest.color
                        });
                      }
                    });
                  });
                  
                  return Array.from(interestMap.values()).map((item, index) => (
                    <div key={`${item.interest}-${index}`} className="flex items-center gap-2 text-white/80">
                      <span
                        className="inline-block w-3 h-3 rounded-full"
                        style={{ backgroundColor: getColor(item.color) }}
                      />
                      <span>{item.interest}</span>
                    </div>
                  ));
                })()}
              </div>

              {/* Chart with Y-axis */}
              <div className="flex gap-4 h-100">
                {/* Y-axis labels based on API counts */}
                {(() => {
                  const breakdown = period === "WEEKLY"
                    ? (analytics?.dailyBreakdownForTopInterests || [])
                    : (analytics?.monthlyBreakdownForTopInterests || []);
                  const allCounts = breakdown.flatMap((m: any) => m.interests.map((i: any) => i.count));
                  const maxCount = Math.max(0, ...allCounts);
                  if (!maxCount) return <div className="w-8" />;
                  const ticks = [1, 0.75, 0.5, 0.25, 0].map(p => Math.ceil(maxCount * p));
                  return (
                    <div className="flex flex-col justify-between text-white/60 text-xs py-2">
                      {ticks.map((t, idx) => (<div key={idx}>{t}</div>))}
                    </div>
                  );
                })()}
                
                {/* Bars per period */}
                {(() => {
                  const breakdown = period === "WEEKLY"
                    ? (analytics?.dailyBreakdownForTopInterests || [])
                    : (analytics?.monthlyBreakdownForTopInterests || []);

                  const containerMinWidth = `${(breakdown.length || 0) * 60}px`;
                  return (
                    <div className="flex items-end gap-6 px-2 min-w-max" style={{ minWidth: containerMinWidth }}>
                      {breakdown.map((m: any) => {
                        const maxCount = Math.max(1, ...m.interests.map((i: any) => i.count));
                        const key = period === "WEEKLY" ? m.date : m.month;
                        const label = period === "WEEKLY"
                          ? new Date(m.date).toLocaleDateString(undefined, { weekday: "short" })
                          : new Date(m.month + "-01").toLocaleString(undefined, { month: "short" });
                        return (
                          <div key={key} className="flex items-end justify-center h-full gap-0 relative">
                            {m.interests.map((i: any, idx: number) => (
                              <div
                                key={`${key}-${i.interest}-${idx}`}
                                className="w-6 rounded-md"
                                style={{
                                  height: `${(i.count / maxCount) * 180 + 20}px`,
                                  backgroundColor: getColor(i.color),
                                }}
                                title={`${i.interest}: ${i.count}`}
                              />
                            ))}
                            <div className="absolute -bottom-6 text-white/60 text-xs">
                              {label}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export default ProgressPage;
