"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BagButton } from "@/components/bag/bag-button";
import { BRAND } from "@/config/brand";
import { cx } from "@/lib/cx";

const SCROLLED_AFTER_PX = 24;

export function Header() {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > SCROLLED_AFTER_PX);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={cx(
        "fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color] duration-300",
        isScrolled ? "border-line/70 bg-paper/80 backdrop-blur-xl" : "border-transparent",
      )}
    >
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between px-5 md:h-20 md:px-10">
        <Link href="/" className="text-[13px] font-semibold tracking-[0.34em]">
          {BRAND.name}
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1 text-sm">
          <Link href="/#lineup" className="rounded-full px-4 py-2 transition-colors hover:bg-ink/5">
            Lineup
          </Link>
          <Link href="/shop" className="rounded-full px-4 py-2 transition-colors hover:bg-ink/5">
            Shop
          </Link>
          <BagButton />
        </nav>
      </div>
    </header>
  );
}
