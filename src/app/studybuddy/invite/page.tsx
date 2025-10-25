"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useState } from "react";

function InviteFriendsPage() {
	const searchParams = useSearchParams();
	const router = useRouter();
	const sessionId = searchParams.get('sessionId');
	const token = searchParams.get('token');
	
	const inviteUrl = `https://dev-app.intuitionx.ai/studybuddy/?token=${token}`;
	const [copied, setCopied] = useState(false);
	
	const handleCopy = () => {
		navigator.clipboard.writeText(inviteUrl);
		setCopied(true);
		setTimeout(() => setCopied(false), 2000);
	};
	
	const handleShare = (platform: string) => {
		const shareText = `Join me for a fun study session on IntuitionX! Let's learn together!\n\nInvite Token: ${token}\n\nJoin now: ${inviteUrl}`;
		
		switch (platform) {
			case 'email':
				window.open(`mailto:?subject=Join Study Session&body=${encodeURIComponent(shareText)}`);
				break;
			case 'whatsapp':
				window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`);
				break;
			case 'facebook':
				window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(inviteUrl)}&quote=${encodeURIComponent(shareText)}`);
				break;
			case 'x':
				window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`);
				break;
		}
	};
	
	const shareOptions = [
		{
			id: 'copy',
			label: 'Copy',
			bg: '#2D2D2D',
			icon: (
				// Copy icon
				<svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
					<path d="M16 1H4C2.89543 1 2 1.89543 2 3V15H4V3H16V1Z" fill="white"/>
					<path d="M8 7C6.89543 7 6 7.89543 6 9V21C6 22.1046 6.89543 23 8 23H20C21.1046 23 22 22.1046 22 21V9C22 7.89543 21.1046 7 20 7H8Z" fill="white"/>
				</svg>
			)
		},
		{
			id: 'gmail',
			label: 'Gmail',
			bg: '#EA4335',
			icon: (
				// Gmail logo
				<svg width="22" height="22" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
					<path fill="#EA4335" d="M12 13.065L2 6.5V19c0 1.105.895 2 2 2h3V11l5 3.565L17 11v10h3c1.105 0 2-.895 2-2V6.5l-10 6.565L2 6.5l10-7 10 7"/>
				</svg>
			)
		},
		{
			id: 'whatsapp',
			label: 'WhatsApp',
			bg: '#25D366',
			icon: (
				// WhatsApp logo
				<svg width="22" height="22" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
					<path fill="#25D366" d="M19.11 5.27A11.6 11.6 0 0 0 6.33 20.58L5 26.68l6.25-1.64A11.6 11.6 0 1 0 19.11 5.27Z"/>
					<path fill="#fff" d="M25.71 18.36c-.18-.3-.65-.48-1.35-.84s-.83-.27-1.15.06c-.32.33-1.27 1.56-1.56 1.87c-.29.31-.58.34-1.08.12c-.5-.22-2.08-.77-3.96-2.46c-1.47-1.31-2.46-2.93-2.75-3.43c-.29-.5-.03-.77.22-1.05c.23-.25.5-.64.76-.95c.26-.31.35-.52.53-.87c.18-.35.1-.64-.01-.89c-.11-.25-1.01-2.41-1.39-3.31c-.38-.9-.76-.76-1.04-.77c-.27-.01-.58-.02-.9-.02s-.83.12-1.27.58c-.44.46-1.66 1.62-1.66 3.95s1.7 4.58 1.94 4.9c.24.32 3.33 5.07 8.06 7.01c1.13.48 2.01.76 2.7.97c1.13.36 2.16.31 2.97.19c.91-.14 2.81-1.15 3.21-2.27c.4-1.12.4-2.07.28-2.27Z"/>
				</svg>
			)
		},
		{
			id: 'facebook',
			label: 'Facebook',
			bg: '#1877F2',
			icon: (
				// Facebook logo
				<svg width="22" height="22" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
					<path fill="#1877F2" d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987H7.898V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89c1.094 0 2.238.195 2.238.195v2.463h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.891h-2.33v6.987C18.343 21.128 22 16.991 22 12Z"/>
				</svg>
			)
		},
		{
			id: 'x',
			label: 'X',
			bg: '#000000',
			icon: (
				// X (Twitter) logo
				<svg width="22" height="22" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
					<path fill="#fff" d="M18.244 2H21l-6.5 7.43L22.5 22H15.4l-4.9-6.6L4.6 22H2l7.2-8.23L1.8 2h7.2l4.4 5.87L18.244 2Zm-2.46 18h1.7L8.3 4H6.53l9.254 16Z"/>
				</svg>
			)
		}
	];
	
	return (
		<main className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-50">
			<div className="bg-[#0f0f0f]/95 border border-[#FFFFFF1A] rounded-3xl p-8 w-full max-w-lg mx-4">
				<div className="text-center mb-8">
					<div className="w-16 h-1 bg-white/20 rounded-full mx-auto mb-6"></div>
					<h2 className="text-2xl font-semibold text-white mb-2">
						Invite friends to Play With !
					</h2>
					{token && (
						<div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#FFFFFF1A] bg-[#FFFFFF0F] text-white/90 text-xs">
							<span className="opacity-70">Invite Token:</span>
							<span className="font-semibold">{token}</span>
						</div>
					)}
				</div>
				
				<div className="grid grid-cols-5 gap-4">
					{shareOptions.map((option) => (
						<button
							key={option.id}
							onClick={() => option.id === 'copy' ? handleCopy() : handleShare(option.id)}
							className="flex flex-col items-center gap-2 p-3 rounded-xl border border-[#FFFFFF14] transition-colors"
							style={{ backgroundColor: option.id === 'copy' ? '#2D2D2D' : option.bg }}
							aria-label={option.label}
						>
							<div className="flex items-center justify-center w-10 h-10">
								{option.icon}
							</div>
							<span className="text-[11px] text-white/90">{option.label}</span>
							{option.id === 'copy' && copied && (
								<span className="text-[11px] text-green-300">Copied!</span>
							)}
						</button>
					))}
				</div>
				
				<div className="mt-8 flex items-center justify-end gap-3">
					<button
						onClick={() => router.push('/studybuddy')}
						className="px-5 py-2 rounded-xl bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] border border-[#FFFFFF14] text-white"
						aria-label="Cancel"
					>
						Cancel
					</button>
					<button
						onClick={handleCopy}
						className="px-5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-[#FFFFFF14] text-white"
						aria-label="Proceed"
					>
						{copied ? 'Copied' : 'Proceed'}
					</button>
				</div>
			</div>
		</main>
	);
}

export default InviteFriendsPage;
