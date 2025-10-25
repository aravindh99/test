"use client";

import React from "react";
import SiteHeader from "@/components/ui/SiteHeader";
import SocketInitializer from "@/providers/SocketInitializer";
import CookieConsent from "@/components/ui/CookieConsent";
import { useCookieConsent } from "@/providers/CookieConsentProvider";

type Props = {
	children: React.ReactNode;
};

export default function ClientShell({ children }: Props) {
	const { acceptCookies, declineCookies } = useCookieConsent();

	return (
		<div className="min-h-screen bg-black text-white">
			<SocketInitializer />
			<SiteHeader />
			{children}
			<CookieConsent onAccept={acceptCookies} onDecline={declineCookies} />
		</div>
	);
}


