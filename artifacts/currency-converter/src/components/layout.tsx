import { Link, useLocation } from "wouter";
import { ArrowRightLeft, Bitcoin, LayoutDashboard, Sun, Moon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();
  const { theme, toggleTheme } = useTheme();

  const navItems = [
    { href: "/", label: "Fiat", icon: ArrowRightLeft },
    { href: "/crypto", label: "Crypto", icon: Bitcoin },
    { href: "/rates", label: "Rates Board", icon: LayoutDashboard },
  ];

  return (
    <div className="min-h-screen flex flex-col items-center bg-background transition-colors duration-200">
      <header className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-primary-foreground font-bold text-sm">
            FX
          </div>
          <span className="font-semibold text-lg tracking-tight">ConvertPro</span>
        </div>

        <div className="flex items-center gap-2">
          <nav className="flex items-center gap-1 bg-muted p-1 rounded-full border border-border/50">
            {navItems.map((item) => {
              const isActive = location === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all duration-200",
                    isActive
                      ? "bg-background text-foreground shadow-sm ring-1 ring-black/5 dark:ring-white/10"
                      : "text-muted-foreground hover:text-foreground hover:bg-background/50"
                  )}
                  data-testid={`nav-${item.label.toLowerCase()}`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="hidden sm:inline">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <Button
            variant="outline"
            size="icon"
            onClick={toggleTheme}
            className="rounded-full border-border/60 shrink-0"
            data-testid="button-theme-toggle"
            aria-label="Toggle dark mode"
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </Button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col">
        {children}
      </main>

      <footer className="w-full border-t border-border mt-auto py-6 text-center text-sm text-muted-foreground">
        <p>Market data is provided for informational purposes only.</p>
      </footer>
    </div>
  );
}
