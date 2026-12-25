"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Scenes fill the viewport and never scroll; management screens keep a
 * reading column on phones and open into columns beside the rail on wide screens.
 */
export function MainFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname.startsWith("/tonight")) {
    return <main className="relative h-dvh w-full overflow-hidden">{children}</main>;
  }
  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-5 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-[max(1.75rem,env(safe-area-inset-top))] md:px-10 md:pt-14 lg:ml-60 lg:mr-0 lg:w-auto lg:max-w-[76rem] lg:px-12 lg:pb-20 lg:pt-10">
      {children}
    </main>
  );
}
