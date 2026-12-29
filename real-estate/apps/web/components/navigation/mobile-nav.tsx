'use client'

import { JaagtaLogo } from '@/components/brand/logo'
import {
  Menu,
} from 'lucide-react'

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'

import Nav from './nav'

import type {
  NavigationGroup,
} from '@/lib/auth/navigation'

type MobileNavProps = {
  groups: NavigationGroup[]
}

export default function MobileNav({
  groups,
}: MobileNavProps) {
  return (
    <Sheet>
      <SheetTrigger
        className={[
          'inline-flex size-9 items-center justify-center',
          'rounded-lg border border-input',
          'bg-background text-foreground shadow-xs',
          'transition-colors',
          'hover:bg-accent hover:text-accent-foreground',
          'focus-visible:outline-none',
          'focus-visible:ring-2 focus-visible:ring-ring',
          'md:hidden',
        ].join(' ')}
        aria-label="Open navigation"
      >
        <Menu className="size-4" />
      </SheetTrigger>

      <SheetContent
        side="left"
        className="w-[280px] border-sidebar-border bg-sidebar p-0 text-sidebar-foreground"
      >
        <SheetHeader className="border-b border-sidebar-border px-5 py-5 text-left">
          <SheetTitle className="flex items-center gap-3 text-sidebar-foreground">
            <JaagtaLogo className="h-8 w-auto" />
            <span className="border-l border-sidebar-border pl-3 text-sm font-medium">
              Real estate
            </span>
          </SheetTitle>
        </SheetHeader>

        <Nav groups={groups} />
      </SheetContent>
    </Sheet>
  )
}