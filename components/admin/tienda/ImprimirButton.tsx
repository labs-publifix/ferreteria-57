"use client";

import { Printer } from "lucide-react";
import { buttonClassName } from "@/components/ui";

export function ImprimirButton() {
  return (
    <button type="button" onClick={() => window.print()} className={`${buttonClassName("primary")} inline-flex items-center gap-2`}>
      <Printer className="size-4" aria-hidden="true" />
      Imprimir
    </button>
  );
}
