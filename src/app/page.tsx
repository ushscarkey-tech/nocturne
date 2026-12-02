"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { isReturning } from "@/lib/returning";

/** The front door: returning travellers go on to tonight's line, newcomers to the intro. */
export default function Home() {
  const router = useRouter();
  useEffect(() => {
    router.replace(isReturning() ? "/tonight" : "/intro");
  }, [router]);
  return null;
}
