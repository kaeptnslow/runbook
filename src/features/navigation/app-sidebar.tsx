"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { HardDriveIcon, PaletteIcon } from "lucide-react"
import { Logo } from "@/components/logo"
import { ProjectTile } from "@/components/project-tile"
import { ThemeToggle } from "@/components/theme-toggle"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar"
import type { NavProject } from "./nav-data"

const projectHref = (id: string) => `/projects/${encodeURIComponent(id)}`

/** Navigation on every page (AC-17). On phones it closes after a choice (AC-18). */
export function AppSidebar({ projects }: { projects: NavProject[] }) {
  const pathname = usePathname()
  const { isMobile, setOpenMobile } = useSidebar()
  const close = () => {
    if (isMobile) setOpenMobile(false)
  }
  const current = (href: string) => pathname === href

  return (
    <Sidebar aria-label="Navigation">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              isActive={current("/")}
              aria-current={current("/") ? "page" : undefined}
              className="text-base font-semibold"
              render={<Link href="/" onClick={close} />}
            >
              <Logo className="size-6! shrink-0" />
              <span>Runbook</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-sidebar-muted">Projects</SidebarGroupLabel>
          <SidebarGroupContent>
            {projects.length === 0 ? (
              <p className="px-2 text-sm text-sidebar-muted">No projects yet.</p>
            ) : (
              <SidebarMenu>
                {projects.map((project) => {
                  const href = projectHref(project.id)
                  return (
                    <SidebarMenuItem key={project.id}>
                      <SidebarMenuButton
                        isActive={current(href)}
                        aria-current={current(href) ? "page" : undefined}
                        render={<Link href={href} onClick={close} />}
                      >
                        <ProjectTile id={project.id} name={project.name} className="size-5 text-xs" />
                        <span>{project.name}</span>
                      </SidebarMenuButton>
                      {project.milestones.length > 0 && (
                        <SidebarMenuSub>
                          {project.milestones.map((m) => {
                            const mHref = `${href}/milestones/${m.id}`
                            return (
                              <SidebarMenuSubItem key={m.id}>
                                <SidebarMenuSubButton
                                  isActive={current(mHref)}
                                  aria-current={current(mHref) ? "page" : undefined}
                                  render={<Link href={mHref} onClick={close} />}
                                >
                                  {m.stand && (
                                    <span className="order-last ml-auto text-xs text-sidebar-muted tabular-nums">
                                      {m.stand}
                                    </span>
                                  )}
                                  <span>{m.name}</span>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                            )
                          })}
                        </SidebarMenuSub>
                      )}
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            )}
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="gap-3 border-t border-sidebar-border">
        <ThemeToggle className="grid w-full grid-cols-3 [&>button]:gap-1 [&>button]:px-1 [&>button]:border-sidebar-muted [&>button]:bg-transparent [&>button]:text-sidebar-foreground [&>button]:hover:bg-sidebar-accent [&>button]:focus-visible:border-sidebar-ring [&>button]:focus-visible:ring-sidebar-ring [&>button]:aria-pressed:border-sidebar-ring [&>button]:aria-pressed:bg-sidebar-accent [&_svg]:size-3.5" />
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="sm"
              isActive={current("/backups")}
              aria-current={current("/backups") ? "page" : undefined}
              render={<Link href="/backups" onClick={close} />}
            >
              <HardDriveIcon aria-hidden="true" />
              <span>Backups</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="sm"
              isActive={current("/design-system")}
              aria-current={current("/design-system") ? "page" : undefined}
              render={<Link href="/design-system" onClick={close} />}
            >
              <PaletteIcon aria-hidden="true" />
              <span>Design System</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
