import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/prisma";
import type { Role, UserStatus } from "@prisma/client";
import { issueLineLinkCode } from "@/lib/integrations/line-link";
import { ALLOWED_EMAIL_DOMAIN } from "@/lib/site-config";
import { syncDirectoryPhotos, syncSingleUserPhoto, getAdminAccessToken } from "@/lib/integrations/google-directory";

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "database" },
  trustHost: true,
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
      allowDangerousEmailAccountLinking: true,
      authorization: {
        params: {
          scope: [
            "openid",
            "email",
            "profile",
            "https://www.googleapis.com/auth/gmail.readonly",
            "https://www.googleapis.com/auth/calendar.events",
            "https://www.googleapis.com/auth/calendar.readonly",
            "https://www.googleapis.com/auth/admin.directory.user.readonly",
          ].join(" "),
          access_type: "offline",
          prompt: "select_account",
          hd: ALLOWED_EMAIL_DOMAIN,
        },
      },
      profile(profile) {
        return {
          id: profile.sub,
          name: profile.name,
          email: profile.email,
          image: profile.picture,
        };
      },
    }),
  ],
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async signIn({ user, profile }) {
      // Restrict to the configured Google Workspace domain (ALLOWED_EMAIL_DOMAIN)
      const email = user?.email ?? (profile as { email?: string })?.email ?? "";
      const hd = (profile as { hd?: string })?.hd;
      const allowed = email.toLowerCase().endsWith(`@${ALLOWED_EMAIL_DOMAIN}`) && hd === ALLOWED_EMAIL_DOMAIN;
      if (!allowed) {
        // Returning a string redirects to that error URL
        return `/login?error=AccessDenied`;
      }
      return true;
    },
    async session({ session, user }) {
      try {
        if (session.user && user?.id) {
          session.user.id = user.id;
          const dbUser = await prisma.user.findUnique({
            where: { id: user.id },
            select: { role: true, teamId: true, active: true, status: true, lineUserId: true, jiraHost: true },
          });
          session.user.role = dbUser?.role ?? "EMPLOYEE";
          session.user.teamId = dbUser?.teamId ?? null;
          session.user.active = dbUser?.active ?? false;
          session.user.status = dbUser?.status ?? "PENDING";
          session.user.lineLinked = !!dbUser?.lineUserId;
          session.user.jiraLinked = !!dbUser?.jiraHost;
        }
      } catch (err) {
        console.error("[session callback error]", err);
      }
      return session;
    },
  },
  events: {
    async signIn({ user, account, profile }) {
      if (!user?.id) return;

      let picture = (profile && "picture" in profile ? profile.picture : null) as string | null;
      const displayName = (profile as { name?: string } | null | undefined)?.name;

      // Fallback: fetch from Google userinfo if picture missing (Google doesn't always include it in id_token)
      if (!picture && account?.access_token && account.provider === "google") {
        try {
          const r = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
            headers: { Authorization: `Bearer ${account.access_token}` },
          });
          if (r.ok) {
            const info = (await r.json()) as { picture?: string; name?: string };
            picture = info.picture ?? null;
          }
        } catch {}
      }

      // Reject Google's default silhouette (single canonical 567-byte PNG returned
      // when user has no profile photo). Storing it pollutes the avatar with a generic
      // figure instead of letting our initial-letter fallback render.
      if (picture) {
        try {
          const head = await fetch(picture, { method: "HEAD" });
          const len = Number(head.headers.get("content-length") ?? "0");
          if (len > 0 && len <= 600) picture = null;
        } catch {}
      }

      if (picture || displayName) {
        await prisma.user.update({
          where: { id: user.id },
          data: {
            ...(picture ? { image: picture } : {}),
            ...(displayName ? { name: displayName } : {}),
          },
        });
      }

      // When a Workspace admin signs in, opportunistically sync everyone's
      // Workspace photo. Failures are non-fatal (e.g. missing scope on first
      // upgrade, or admin role lost). Runs in background — don't block sign-in.
      if (account?.access_token && account.provider === "google") {
        const dbUser = await prisma.user.findUnique({
          where: { id: user.id },
          select: { role: true },
        });
        if (dbUser?.role === "ADMIN" || dbUser?.role === "CEO") {
          syncDirectoryPhotos(account.access_token)
            .then((r) => {
              console.log(
                `[directory-sync] updated=${r.updated.length} noPhoto=${r.skippedNoPhoto.length} errors=${r.errors.length}`,
              );
              for (const e of r.errors.slice(0, 3)) {
                console.log(`[directory-sync] error ${e.email}: ${e.error}`);
              }
            })
            .catch((err) => console.error("[directory-sync]", err));
        }
      }
    },
    async createUser({ user }) {
      if (!user.id) return;
      // Guard against this firing on account-relink flows (e.g. after deleting
      // an Account row): if the user already has a lineLinkCode, treat it as
      // an existing user and don't reset role/status.
      const existing = await prisma.user.findUnique({
        where: { id: user.id },
        select: { lineLinkCode: true },
      });
      if (existing?.lineLinkCode) return;
      // All new users start as EMPLOYEE + PENDING (require admin approval)
      await prisma.user.update({
        where: { id: user.id },
        data: {
          role: "EMPLOYEE",
          status: "PENDING",
          active: false,
        },
      });
      await issueLineLinkCode(user.id);

      // Pull this user's Workspace photo right away using a stored admin token.
      // Fire-and-forget so it never blocks sign-in.
      if (user.email && user.id) {
        const userId = user.id;
        const userEmail = user.email;
        (async () => {
          try {
            const token = await getAdminAccessToken();
            if (!token) return;
            const r = await syncSingleUserPhoto(userId, userEmail, token);
            console.log(
              `[directory-sync new-user] ${userEmail} → ${r.status}${r.error ? ": " + r.error : ""}`,
            );
          } catch (err) {
            console.error("[directory-sync new-user]", err);
          }
        })();
      }
    },
  },
});

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      name?: string | null;
      image?: string | null;
      role: Role;
      status: UserStatus;
      teamId: string | null;
      active: boolean;
      lineLinked: boolean;
      jiraLinked: boolean;
    };
  }
}
