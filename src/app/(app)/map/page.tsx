"use client";

// The catch map lives on Home. Old links to /map open Home at the map.
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function MapPage() {
  const router = useRouter();
  useEffect(() => router.replace("/#map"), [router]);
  return <div className="min-h-dvh" />;
}
