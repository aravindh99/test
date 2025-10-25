"use client";

import { useEffect } from "react";
import { getSocket } from "@/lib/socket";

export default function SocketInitializer() {
	useEffect(() => {
		const socket = getSocket();
		// Optional: basic debug logs to ensure connection lifecycle is visible
		const onConnect = () => console.log("🔌 Socket connected:", socket.id);
		const onDisconnect = (reason: string) => console.log("❌ Socket disconnected:", reason);
		socket.on("connect", onConnect);
		socket.on("disconnect", onDisconnect);
		return () => {
			socket.off("connect", onConnect);
			socket.off("disconnect", onDisconnect);
		};
	}, []);

	return null;
}


