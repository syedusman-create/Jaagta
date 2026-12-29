import { redirect } from 'next/navigation'

import AppShell from '@/components/layout/app-shell'
import Content from '@/components/layout/content'
import Footer from '@/components/layout/footer'
import Header from '@/components/layout/header'
import Sidebar from '@/components/layout/sidebar'

import BackButton from '@/components/navigation/back-button'
import MobileNav from '@/components/navigation/mobile-nav'
import Nav from '@/components/navigation/nav'
import UserMenu from '@/components/navigation/user-menu'

import { getNavigationForRole } from '@/lib/auth/navigation'
import { normalizeCrmRole } from '@/lib/auth/roles'
import { createClient } from '@/lib/backend/server'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const backend = await createClient()

  const {
    data: { user },
  } = await backend.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profile, error: profileError } =
    await backend
      .from('users')
      .select('full_name, role, is_active')
      .eq('id', user.id)
      .maybeSingle()

  if (profileError) {
    throw new Error(profileError.message)
  }

  // Signed in, but not part of an agency yet
  if (!profile) {
    redirect('/welcome')
  }

  const role = normalizeCrmRole(
    profile.role,
  )

  if (!role || !profile.is_active) {
    redirect('/unauthorized')
  }

  const fullName =
    profile?.full_name ??
    user.email ??
    'User'

  const navigation =
    getNavigationForRole(role)

  return (
    <AppShell
      sidebar={
        <Sidebar>
          <Nav groups={navigation} />

          <UserMenu
            fullName={fullName}
            role={role}
          />
        </Sidebar>
      }
      header={
        <Header>
          <div className="flex w-full items-center gap-3">
            <MobileNav groups={navigation} />

            <BackButton />

            <div className="min-w-0">
              <p className="truncate text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Jaagta
              </p>

              <h1 className="truncate text-base font-semibold tracking-tight">
                Workspace
              </h1>
            </div>
          </div>
        </Header>
      }
      content={
        <Content>
          {children}
        </Content>
      }
      footer={
        <Footer>
          <span>
            Real estate
          </span>
        </Footer>
      }
    />
  )
}