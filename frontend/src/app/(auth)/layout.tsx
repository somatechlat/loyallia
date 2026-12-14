"use client";
import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";

import Link from "next/link";
import { useI18n } from "@/lib/i18n";

/** SEC: the surfaces a user still holding a temporary password may open —
 *  the forced-change screen itself plus the emailed-recovery routes. */
const FLAGGED_ALLOWED_PATHS = ['/change-password-required', '/forgot-password', '/reset-password'];

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  // SEC: a user still holding a temporary password is routed to the
  // forced-change screen. The recovery surfaces stay reachable: the emailed
  // reset link also replaces the temporary credential.
  useEffect(() => {
    if (loading || !user) return;
    if (user.must_change_password) {
      if (!FLAGGED_ALLOWED_PATHS.some((p) => pathname.startsWith(p))) {
        router.replace('/change-password-required');
      }
      return;
    }
    if (pathname !== '/change-password-required') {
      router.replace('/');
    }
  }, [user, loading, pathname, router]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-600 via-brand-500 to-purple-600 flex items-center justify-center p-4">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-white/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-purple-400/20 rounded-full blur-3xl" />
      </div>
      <div className="relative w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-white/20 backdrop-blur rounded-2xl mb-4 border border-white/30">
            <span className="text-2xl font-black text-white">L</span>
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight">
            Loyallia
          </h1>
          <p className="text-white/70 mt-1 text-sm">
            {t("auth.layout.tagline")}
          </p>
        </div>
        <div className="card p-8 shadow-2xl !overflow-visible">{children}</div>

        <div className="text-center mt-6 space-y-2">
          <p className="text-[10px] text-white/50 space-x-3">
            <Link
              href="/legal/terms"
              className="hover:text-white transition-colors"
            >
              {t("auth.layout.terms")}
            </Link>
            <span>|</span>
            <Link
              href="/legal/privacy"
              className="hover:text-white transition-colors"
            >
              {t("auth.layout.privacy")}
            </Link>
          </p>
          <p className="text-[10px] text-white/30 tracking-wide leading-relaxed">
            <span className="font-semibold text-white/50">Loyallia</span> ·
            {t("auth.layout.subTagline")}
            <br />
            {process.env.NEXT_PUBLIC_PARTNER_URL && (
              <a
                href={process.env.NEXT_PUBLIC_PARTNER_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[9px] opacity-60 hover:opacity-100 transition-opacity"
              >
                {t("auth.layout.poweredBy")}
              </a>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
