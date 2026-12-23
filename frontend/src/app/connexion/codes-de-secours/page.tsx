import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { AuthLayout } from "@/components/auth-layout";
import { RecoveryCodes } from "@/components/recovery-codes";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { RECOVERY_COOKIE } from "@/lib/session";

export const metadata: Metadata = { title: "Codes de secours" };

const CODE = /^[0-9A-Z]{5}-[0-9A-Z]{5}$/;

/** Après l'activation de la double authentification : les codes de secours, une seule fois. */
export default async function RecoveryCodesPage() {
  const raw = (await cookies()).get(RECOVERY_COOKIE)?.value ?? "";
  const codes = raw.split(",").filter((c) => CODE.test(c));
  if (!codes.length) redirect("/espaces");

  return (
    <AuthLayout>
      <p className="text-[13px] leading-5 font-bold tracking-[0.14em] text-brand-700 uppercase">Double authentification activée</p>
      <h1 className="mt-2 text-[28px] leading-8 sm:text-[36px] sm:leading-10 font-bold tracking-tight">Notez vos codes de secours</h1>
      <p className="mt-3 max-w-[380px] text-[15px] leading-[22px] sm:leading-[25px] text-muted">
        Si vous perdez votre téléphone, chacun de ces codes remplace une fois le code de l&apos;application.
      </p>
      <div className="mt-6">
        <Alert tone="warning">Ils ne seront plus affichés. Gardez-les hors de votre téléphone : papier rangé, ou gestionnaire de mots de passe.</Alert>
      </div>
      <div className="mt-6">
        <RecoveryCodes codes={codes} />
      </div>
      <form action="/api/session/codes-vus" method="post" className="mt-8">
        <Button type="submit" size="lg" className="h-[52px] w-full rounded-xl text-[16px]">
          J&apos;ai mis mes codes en lieu sûr
          <ChevronRight aria-hidden />
        </Button>
      </form>
    </AuthLayout>
  );
}
