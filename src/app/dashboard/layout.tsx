import { DashboardBreadcrumb } from "@/features/dashboard/components/dashboard-breadcrumb";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/features/dashboard/components/app-sidebar";
import { AuthGuard } from "@/components/auth-guard";
import { CalculatorHeaderButton } from "@/features/dashboard/components/calculator-header-button";
import { CalculatorWrapper } from "@/features/dashboard/components/calculator-wrapper";
import type { Metadata } from "next";

interface Props {
  children: React.ReactNode;
}

export const metadata: Metadata = {
  title: 'Dashboard',
  description: 'Panel principal',
}

export default function DashboardLayout({ children }: Props) {
  return (
    <AuthGuard>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset>
          <header className="flex h-16 shrink-0 items-center justify-between gap-2 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12 border-b border-border/40 px-4">
            <div className="flex items-center gap-2">
              <SidebarTrigger className="-ml-1" />
              <Separator
                orientation="vertical"
                className="mr-2 data-[orientation=vertical]:h-4 my-auto"
              />
              <DashboardBreadcrumb />
            </div>
            <div className="flex items-center gap-2">
              <CalculatorHeaderButton />
            </div>
          </header>
          <div className="px-4">
            {children}
          </div>
          <CalculatorWrapper />
        </SidebarInset>
      </SidebarProvider>
    </AuthGuard>
  )
}