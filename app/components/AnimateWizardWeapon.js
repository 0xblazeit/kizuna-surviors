"use client";

import Image from "next/image";

export default function AnimateWizardWeapon() {
  return (
    <div className="my-4 flex justify-center" aria-hidden="true">
      <div className="relative h-28 w-28 animate-[float_3s_ease-in-out_infinite]">
        <Image
          src="/assets/game/weapons/weapon-wand-icon.svg"
          alt=""
          fill
          className="object-contain drop-shadow-[0_0_16px_rgba(243,156,18,0.45)]"
        />
      </div>
    </div>
  );
}
