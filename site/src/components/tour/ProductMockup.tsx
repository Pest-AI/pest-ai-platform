import { useState } from "react";
import { cn } from "@/lib/utils";
import { FEATURED } from "./geo";
import { PhoneApp, type Mode } from "./PhoneApp";
import { WebOs, type Screen } from "./WebOs";

/**
 * Maquette interactive de l'accueil (lot Site 3d) : le Web OS et l'app terrain côte à côte,
 * navigables librement, sans parcours imposé. La carte satellite est réelle ; une parcelle
 * choisie dans la console devient le champ du producteur sur le téléphone, et un diagnostic
 * validé dans la console arrive dans son app. Exploitants et chiffres fictifs.
 */
export function ProductMockup() {
  const [screen, setScreen] = useState<Screen>("carte");
  const [selected, setSelected] = useState<string | null>(FEATURED.id);
  const [validated, setValidated] = useState(false);
  const [mode, setMode] = useState<Mode>("producteur");

  return (
    <div className="font-os text-left">
      <div className="grid gap-4 rounded-[1.6rem] bg-os-deep p-3 sm:p-4 lg:grid-cols-[minmax(0,1fr)_16rem] lg:rounded-[2rem] lg:p-5">
        <div className="h-[32rem] min-w-0 shadow-2xl sm:h-[36rem]">
          <WebOs
            screen={screen}
            setScreen={setScreen}
            selected={selected}
            setSelected={setSelected}
            validated={validated}
            validate={() => setValidated(true)}
          />
        </div>
        <div className="mx-auto w-full max-w-[16rem]">
          <div className="mb-2 flex justify-center gap-1 rounded-full bg-white/10 p-1">
            {(["producteur", "agent"] as Mode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                aria-pressed={mode === m}
                className={cn(
                  "flex-1 rounded-full px-3 py-1 text-[11px] font-bold transition focus-visible:ring-2 focus-visible:ring-os-gold focus-visible:outline-none",
                  mode === m ? "bg-white text-os-forest" : "text-white/75 hover:text-white",
                )}
              >
                {m === "producteur" ? "App producteur" : "App agent"}
              </button>
            ))}
          </div>
          <div className="rounded-[2.3rem] bg-black p-2 shadow-2xl ring-1 ring-white/15">
            <div className="h-[31rem] overflow-hidden rounded-[1.9rem] sm:h-[33rem]">
              <PhoneApp
                mode={mode}
                selected={selected}
                setSelected={(id) => setSelected(id)}
                validated={validated}
              />
            </div>
          </div>
        </div>
        <p className="text-center text-[12px] text-white/70 lg:col-span-2">
          Maquette interactive : cliquez sur les parcelles, le menu de la console et l'écran du
          téléphone. Fond satellite réel ; exploitants et chiffres fictifs.
        </p>
      </div>
    </div>
  );
}
