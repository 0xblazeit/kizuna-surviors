"use client";

import { Eye, Key, PawPrint } from "@phosphor-icons/react";
import AnimateWizardWeapon from "./AnimateWizardWeapon";

export function AccessDenied() {
  return (
    <section
      aria-label="Arena access instructions"
      className="w-full max-w-2xl rounded-xl border border-white/15 bg-black/65 p-6 text-white backdrop-blur-xs"
    >
      <div className="mx-auto text-center space-y-4">
        <p className="text-xl leading-relaxed text-white md:text-2xl">
          The path forward is treacherous for those unprepared. Connect your wallet to enter the arena, and hold Shape
          L2 NFTs to unlock bonus weapons against the horde.
        </p>
        <ul className="flex flex-col items-center justify-center gap-2 text-xl leading-relaxed text-white md:text-2xl">
          <li className="flex items-center gap-2">
            <PawPrint className="h-6 w-6 text-[#f39c12]" aria-hidden="true" />
            <a
              className="text-white underline underline-offset-4 hover:text-[#f39c12]"
              href="https://highlight.xyz/mint/shape:0xb96f9C2345395Aa7b1A3f3984e398436457e5561"
              target="_blank"
              rel="noopener noreferrer"
            >
              ShapeCraft Survivors Genesis
            </a>
          </li>
          <li className="flex items-center gap-2">
            <Key className="h-6 w-6 text-[#f39c12]" aria-hidden="true" />
            <a
              className="text-white underline underline-offset-4 hover:text-[#f39c12]"
              href="https://highlight.xyz/mint/shape:0x05aA491820662b131d285757E5DA4b74BD0F0e5F:31b18ae4b8b0b0be466ec33560d51935"
              target="_blank"
              rel="noopener noreferrer"
            >
              ShapeCraft Key
            </a>
          </li>
          <li className="flex items-center gap-2">
            <Eye className="h-6 w-6 text-[#f39c12]" aria-hidden="true" />
            <a
              className="text-white underline underline-offset-4 hover:text-[#f39c12]"
              href="https://highlight.xyz/mint/shape:0xF3851e1b7824BD920350E6Fe9B890bb76d01C9f7"
              target="_blank"
              rel="noopener noreferrer"
            >
              Awakened
            </a>
          </li>
        </ul>
      </div>
      <AnimateWizardWeapon />
    </section>
  );
}
