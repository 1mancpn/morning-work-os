import { redirect } from "next/navigation";
import Link from "next/link";
import { auth, signOut } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { LogOut } from "lucide-react";
import { LogoutMenuItem } from "@/components/logout-menu-item";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.status === "APPROVED") redirect("/dashboard");

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-dots opacity-30" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[500px] bg-[radial-gradient(ellipse_at_top,_oklch(1_0_0_/_6%)_0%,_transparent_60%)]" />

      <header className="relative z-10 border-b border-tint/5 bg-black/40 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2">
            <img src="/logo-sun.png" alt="" className="size-8" />
            <div className="leading-tight">
              <div className="text-sm font-semibold">Morning Standup</div>
              <div className="text-[10px] font-mono text-muted-foreground">by Codelabs Tech</div>
            </div>
          </Link>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="gap-2 hover:bg-tint/5">
                <Avatar className="size-7">
                  {session.user.image && <AvatarImage src={session.user.image} />}
                  <AvatarFallback className="bg-muted text-xs">
                    {session.user.name?.[0] ?? session.user.email?.[0] ?? "?"}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden max-w-[160px] truncate text-sm sm:inline">
                  {session.user.name ?? session.user.email}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div className="flex flex-col">
                  <span className="text-sm font-medium">{session.user.name}</span>
                  <span className="text-xs font-normal text-muted-foreground">{session.user.email}</span>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <LogoutMenuItem />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <main className="relative z-10 flex-1 px-6 py-10">
        <div className="mx-auto max-w-3xl animate-fade-up">{children}</div>
      </main>

      <footer className="relative z-10 border-t border-tint/5 py-4">
        <div className="mx-auto max-w-4xl px-6 text-center text-[11px] text-muted-foreground">
          Morning Standup · Codelabs Tech
        </div>
      </footer>
    </div>
  );
}
