"use client";

import React from "react";
import { usePathname } from "next/navigation";

export function PageTransition({
  immersive = false,
  children,
}: {
  immersive?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname() || "/";
  return (
    <div
      key={pathname}
      className={immersive ? "animate-fade-only" : "animate-fade-up"}
    >
      {children}
    </div>
  );
}
