"use client";

import Link from "next/link";

export default function EditProfilePage() {
	return (
		<main className="min-h-[calc(100vh-80px)] bg-black text-white px-8 pb-12">
			<div className="max-w-7xl mx-auto pt-10">
				<div className="mb-8">
					<h1 className="text-5xl font-extrabold mb-2">Edit Profile</h1>
					<p className="text-white/70">Edit your profile details below</p>
				</div>

				<div className="rounded-3xl border border-[#FFFFFF14] bg-[#0c0c0c]/80 p-10">
					<div className="flex flex-col items-center">
						<div className="w-52 h-52 rounded-full border border-[#FFFFFF1A] flex items-center justify-center text-6xl mb-6">🤖</div>
						<button className="px-4 py-2 rounded-xl bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] border border-[#FFFFFF14]">Change avatar</button>
					</div>

					<div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-10">
						<div>
							<label className="block text-sm text-white/70 mb-2">Name</label>
							<input className="w-full px-4 py-3 rounded-xl bg-[#1A1A1A] border border-[#FFFFFF1A] text-white placeholder-white/60" placeholder="Maaran" />
						</div>
						<div>
							<label className="block text-sm text-white/70 mb-2">Enter your Phone no :</label>
							<input className="w-full px-4 py-3 rounded-xl bg-[#1A1A1A] border border-[#FFFFFF1A] text-white placeholder-white/60" placeholder="+91 123564785" />
						</div>
						<div>
							<label className="block text-sm text-white/70 mb-2">Age</label>
							<input className="w-full px-4 py-3 rounded-xl bg-[#1A1A1A] border border-[#FFFFFF1A] text-white placeholder-white/60" placeholder="25" />
						</div>
						<div>
							<label className="block text-sm text-white/70 mb-2">Gender</label>
							<div className="flex gap-3 flex-wrap">
								<button className="px-4 py-2 rounded-xl bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] border border-[#FFFFFF14]">Male</button>
								<button className="px-4 py-2 rounded-xl bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] border border-[#FFFFFF14]">Female</button>
								<button className="px-4 py-2 rounded-xl bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] border border-[#FFFFFF14]">Prefer not to say</button>
								<button className="px-4 py-2 rounded-xl bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] border border-[#FFFFFF14]">Other</button>
							</div>
						</div>
					</div>

					<div className="flex items-center gap-4 mt-10">
						<Link href="/account" className="px-6 py-2 rounded-xl bg-[#6b2424]/50 hover:bg-[#6b2424]/70 border border-[#FFFFFF14]">Discard</Link>
						<button className="px-6 py-2 rounded-xl bg-[#FFFFFF0F] hover:bg-[#FFFFFF1A] border border-[#FFFFFF14]">Save</button>
					</div>
				</div>
			</div>
		</main>
	);
}
