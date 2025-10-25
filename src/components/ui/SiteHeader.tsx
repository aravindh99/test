"use client";

import { Bell, User, Menu, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import React, { useEffect, useMemo, useState, useTransition } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { clearAllAuthData, isAuthenticated } from "@/lib/auth";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getBaseApiUrl, getCurrentUser } from "@/lib/utils";

const SiteHeader: React.FC = () => {
  const router = useRouter();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const [isPending, startTransition] = useTransition();
  const normalizePath = (p?: string) => (p || '').replace(/\/+$/, '') || '/';
  const isHome = normalizePath(pathname) === "/home";
  useEffect(() => {
    // Mark as hydrated and update auth state
    setIsHydrated(true);
    setIsLoggedIn(isAuthenticated());

    const handleAuthStateChange = () => {
      setIsLoggedIn(isAuthenticated());
    };

    const handleStorage = () => {
      setIsLoggedIn(isAuthenticated());
    };

    // Listen for custom auth state changes
    window.addEventListener("authStateChanged", handleAuthStateChange);
    // Listen for storage changes from other tabs
    window.addEventListener("storage", handleStorage);
    
    return () => {
      window.removeEventListener("authStateChanged", handleAuthStateChange);
      window.removeEventListener("storage", handleStorage);
    };
  }, [router]);

  // Close mobile menu when pathname changes
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  const { userId } = useMemo(() => {
    const u = getCurrentUser();
    return { userId: u?.userId };
  }, [isHydrated, isLoggedIn]);

  const { data: notifData, isFetching: loadingNotif, refetch: refetchNotif } = useQuery({
    queryKey: ["notifications", userId],
    enabled: Boolean(isHydrated && isLoggedIn && userId),
    queryFn: async () => {
      const baseApiUrl = getBaseApiUrl();
      if (!userId) return { items: [] } as { items: any[] };
      const res = await fetch(`${baseApiUrl}/api/ix-user-service/notifications?limit=20&skip=0&userId=${encodeURIComponent(userId)}`);
      const json = await res.json();
      return { items: json?.data?.items || [] } as { items: any[] };
    },
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!notifData) return;
    startTransition(() => setNotifications(notifData.items));
  }, [notifData]);

  // Ensure initial cache fill when becoming logged-in
  useEffect(() => {
    if (isHydrated && isLoggedIn) {
      refetchNotif();
    }
  }, [isHydrated, isLoggedIn, refetchNotif]);

  // Reset signing out state when user becomes logged out
  useEffect(() => {
    if (!isLoggedIn && isSigningOut) {
      setIsSigningOut(false);
    }
  }, [isLoggedIn, isSigningOut]);

  const handleSignOut = () => {
    setIsSigningOut(true);
    clearAllAuthData();
    router.replace("/");
  };

  return (
    <header className="flex items-center justify-between px-6 py-4 h-20 bg-black">
      {/* Logo - always clickable since all routes are now public */}
      <Link href="/home" className="text-2xl font-bold hover:opacity-80 transition-opacity shrink-0">
        <div className="focus:outline-none focus:ring-2 focus:ring-orange-500 rounded">
          Intuition<span className="bg-gradient-to-r from-[#FF375F] via-[#FF375F] to-[#FF9F0A] bg-clip-text text-transparent">X</span>
        </div>
      </Link>
      {isLoggedIn && isHydrated && (
        <nav className="hidden md:flex items-center space-x-8 min-w-fit">
          {[
            { href: "/home", label: "Home" },
            { href: "/progress", label: "Progress" },
            { href: "/quiz", label: "Quizzes" },
            { href: "/studybuddy", label: "Study Buddies" },
            { href: "/syllabus", label: "Syllabus" },
            { href: "/sessions", label: "Sessions" },
            { href: "/impact", label: "Impact Hub" },
          ].map((item) => {
            const isActive = normalizePath(pathname) === normalizePath(item.href) || normalizePath(pathname).startsWith(normalizePath(item.href) + '/');
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`text-white hover:text-gray-300 transition-colors pb-2 ${isActive ? "border-b" : "border-b-0"}`}
                style={
                  isActive
                    ? {
                        borderBottom: '1px solid transparent',
                        borderImageSlice: 1,
                        borderImageSource:
                          "linear-gradient(90deg, #0A84FF 0%, #5E5CE6 25%, #BF5AF2 50%, #FF375F 75%, #FF9F0A 94.71%)",
                      }
                    : undefined
                }
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      )}
      <div className="hidden md:flex items-center space-x-4">
        {isLoggedIn && (
          <button
            type="button"
            aria-label="Notifications"
            onClick={() => { setNotifOpen(true); refetchNotif(); }}
            className="relative text-white hover:text-gray-300 focus:outline-none cursor-pointer"
          >
            <Bell className="w-6 h-6" />
            {(() => {
              const unread = notifications?.filter((n) => n.status === 'unread').length || 0;
              if (!unread) return null;
              const label = unread > 99 ? '99+' : String(unread);
              return (
                <span className="absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] leading-[18px] text-center font-semibold">
                  {label}
                </span>
              );
            })()}
          </button>
        )}
        {isLoggedIn && (
          <div className="relative">
            <User
              className="w-6 h-6 text-white cursor-pointer hover:text-gray-300 transition-colors focus:outline-none"
              onClick={() => router.push("/account")}
              aria-label="Account"
              role="button"
              tabIndex={0}
            />
            {(normalizePath(pathname) === "/account" || normalizePath(pathname).startsWith("/account/")) && (
              <div 
                className="absolute -bottom-2 left-0 right-0 h-0.5"
                style={{
                  background: "linear-gradient(90deg, #0A84FF 0%, #5E5CE6 25%, #BF5AF2 50%, #FF375F 75%, #FF9F0A 94.71%)"
                }}
              />
            )}
          </div>
        )}
        <button className="bg-[#131313] cursor-pointer hover:bg-[#ffffff2a] text-white px-4 py-2 rounded-lg transition-colors focus:outline-none">
          Download
        </button>
        <button
          type="button"
          aria-label={isLoggedIn ? "Sign out" : "Sign in"}
          onClick={() => {
            if (isLoggedIn) {
              handleSignOut();
            } else if (!isSigningOut) {
              router.push("/");
            }
          }}
          className="bg-[#131313] cursor-pointer hover:bg-[#ffffff2a] text-white px-4 py-2 rounded-lg transition-colors focus:outline-none"
        >
          {isSigningOut ? 'Signing out…' : (isLoggedIn ? 'Sign out' : 'Sign in')}
        </button>
      </div>
      {/* Notifications Drawer */}
      {notifOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/60" onClick={() => setNotifOpen(false)} />
          <aside className="relative w-full sm:w-[460px] h-full bg-[#0b0b0b] border-l border-white/10 overflow-y-auto">
            <div className="sticky top-0 z-10 flex items-center justify-between px-4 py-4 bg-[#0b0b0b]/90 backdrop-blur border-b border-white/10">
              <h3 className="text-xl font-semibold text-white">Notifications</h3>
              <button onClick={() => setNotifOpen(false)} aria-label="Close" className="text-white/70 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-4 space-y-3">
              {loadingNotif ? (
                <div className="text-white/70">Loading...</div>
              ) : notifications.length === 0 ? (
                <div className="text-white/60">No notifications</div>
              ) : (
                notifications.map((n, idx) => (
                  <button
                    key={n._id}
                    onClick={async () => {
                      // Mark as read if unread
                      try {
                        if (n.status === 'unread' && n.notificationId) {
                          const baseApiUrl = getBaseApiUrl();
                          // optimistic update
                          setNotifications((prev) => {
                            const next = [...prev];
                            if (next[idx]) next[idx] = { ...next[idx], status: 'read' };
                            return next;
                          });
                          await fetch(`${baseApiUrl}/api/ix-user-service/notifications/${encodeURIComponent(n.notificationId)}/status`, {
                            method: 'PUT',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ status: 'read' }),
                          });
                          queryClient.invalidateQueries({ queryKey: ["notifications", userId] });
                        }
                      } catch {}

                      setNotifOpen(false);
                      const target = n.clickAction === 'account' ? '/account' : '/home';
                      router.push(target);
                    }}
                    className="w-full text-left rounded-2xl p-4 bg-[#111111] hover:bg-[#161616] border border-white/10 flex items-start gap-3"
                  >
                    <img src={n.imageUrl || '/ix.png'} alt="ix" className="w-10 h-10 rounded-lg object-cover" />
                    <div className="flex-1">
                      <div className="text-white font-medium">{n.title}</div>
                      <div className="text-white/80 text-sm">{n.body}</div>
                      <div className="text-white/40 text-xs mt-1">{new Date(n.createdAt).toLocaleString()}</div>
                    </div>
                    {n.status === 'unread' && <span className="mt-1 w-2 h-2 bg-blue-500 rounded-full" />}
                  </button>
                ))
              )}
            </div>
          </aside>
        </div>
      )}
      {/* Mobile Hamburger (only when desktop nav is hidden) */}
      {isLoggedIn && isHydrated && (
      <div className="flex md:hidden">
        <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
          <SheetTrigger aria-label="Open menu" className="text-white p-2 rounded-lg hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-orange-500 md:hidden">
            <Menu className="w-6 h-6" />
          </SheetTrigger>
          <SheetContent side="right" className="bg-black text-white border-l border-white/10">
            <SheetHeader>
              <SheetTitle>
                <span className="text-2xl font-bold text-white">Intuition<span className="bg-gradient-to-r from-[#FF375F] via-[#FF375F] to-[#FF9F0A] bg-clip-text text-transparent">X</span></span>
              </SheetTitle>
            </SheetHeader>
            <div className="flex flex-col gap-4 p-4">
              {[
                { href: "/home", label: "Home" },
                { href: "/progress", label: "Progress" },
                { href: "/quiz", label: "Quizzes" },
                { href: "/studybuddy", label: "Study Buddies" },
                { href: "/syllabus", label: "Syllabus" },
                { href: "/sessions", label: "Sessions" },
                { href: "/impact", label: "Impact Hub" },
              ].map((item) => {
                const isActive = normalizePath(pathname) === normalizePath(item.href) || normalizePath(pathname).startsWith(normalizePath(item.href) + '/');
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`text-white hover:text-gray-300 transition-colors text-lg pb-2 ${isActive ? "border-b" : "border-b-0"}`}
                    style={
                      isActive
                        ? {
                            borderBottom: '1px solid transparent',
                            borderImageSlice: 1,
                            borderImageSource:
                              "linear-gradient(90deg, #0A84FF 0%, #5E5CE6 25%, #BF5AF2 50%, #FF375F 75%, #FF9F0A 94.71%)",
                          }
                        : undefined
                    }
                  >
                    {item.label}
                  </Link>
                );
              })}
              <div className="h-px bg-white/10 my-2" />
              <button className="text-left text-white hover:text-gray-300 transition-colors text-lg focus:outline-none">Notifications</button>
              <button onClick={() => { router.push('/account'); setIsMobileMenuOpen(false); }} className="text-left text-white hover:text-gray-300 transition-colors text-lg focus:outline-none">Account</button>
              <div className="h-px bg-white/10 my-2" />
              <button className="bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded-lg transition-colors w-full focus:outline-none">Download</button>
              {isLoggedIn ? (
                <button
                  type="button"
                  aria-label="Sign out"
                  onClick={handleSignOut}
                  className="bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded-lg transition-colors w-full focus:outline-none"
                >
                  Sign out
                </button>
              ) : (
                <button
                  type="button"
                  aria-label="Sign up"
                  onClick={() => router.push("/signup")}
                  className="bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded-lg transition-colors w-full focus:outline-none"
                >
                  Sign Up
                </button>
              )}
            </div>
          </SheetContent>
        </Sheet>
      </div>
      )}
    </header>
  );
};

export default SiteHeader;


