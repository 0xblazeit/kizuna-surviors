"use client";

import FooterContent from "@/app/components/FooterContent";

export default function Footer() {
  return (
    <footer className="fixed bottom-0 left-0 z-50 w-full p-2 text-slate-200">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent to-black" />
      <div className="relative flex flex-col gap-y-1 text-center">
        <FooterContent />
      </div>
    </footer>
  );
}
