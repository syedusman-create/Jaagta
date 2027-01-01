'use client'

import { startTransition as startSave, useActionState } from 'react'

import { Button } from '@/components/ui/button'
import { saveSite } from '@/lib/site/settings-actions'
import { siteAddress } from '@/lib/site/types'
import type { Tables } from '@realestate-crm/database'

type Props = { site: Tables<'agency_sites'> | null; suggestedSlug: string }

const field = 'mt-1.5 block w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring'

export function SiteEditor({ site, suggestedSlug }: Props) {
  const [state, action, pending] = useActionState(saveSite, { ok: false, message: '' })

  return (
    <form
      // onSubmit keeps what was typed; a form action would empty the fields
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        startSave(() => action(data))
      }}
      className="space-y-5 rounded-xl border bg-card p-5"
    >
      <label className="flex items-start gap-3 rounded-lg border bg-muted/40 p-4">
        <input type="checkbox" name="is_published" defaultChecked={site?.is_published ?? false} className="mt-0.5 size-5 accent-[var(--action)]" />
        <span className="text-sm">
          <span className="block font-semibold">Show my website to everyone</span>
          <span className="mt-0.5 block text-muted-foreground">Active listings of available homes appear on it. Home numbers never do.</span>
        </span>
      </label>

      <label className="block text-sm font-medium">
        Web address
        <input name="slug" required minLength={3} maxLength={40} defaultValue={site?.slug ?? suggestedSlug} autoCapitalize="none"
          onBlur={(event) => {
            event.target.value = siteAddress(event.target.value)
          }}
          className={`${field} h-10`} />
        <span className="mt-1 block text-xs font-normal text-muted-foreground">If you change this later, links you already shared will stop working.</span>
      </label>
      <label className="block text-sm font-medium">
        Headline
        <input name="headline" maxLength={120} defaultValue={site?.headline ?? ''} placeholder="Homes in Whitefield, from someone who lives here" className={`${field} h-10`} />
      </label>
      <label className="block text-sm font-medium">
        Areas you work in
        <input name="areas" maxLength={200} defaultValue={site?.areas ?? ''} placeholder="Whitefield, Marathahalli and Bellandur" className={`${field} h-10`} />
      </label>
      <label className="block text-sm font-medium">
        About you
        <textarea name="about" rows={5} maxLength={2000} defaultValue={site?.about ?? ''} className={`${field} py-2`} />
      </label>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          Phone
          <input name="phone" type="tel" maxLength={20} defaultValue={site?.phone ?? ''} className={`${field} h-10`} />
        </label>
        <label className="block text-sm font-medium">
          WhatsApp
          <input name="whatsapp" type="tel" maxLength={20} defaultValue={site?.whatsapp ?? ''} className={`${field} h-10`} />
        </label>
        <label className="block text-sm font-medium">
          Email
          <input name="email" type="email" maxLength={200} defaultValue={site?.email ?? ''} className={`${field} h-10`} />
        </label>
        <label className="block text-sm font-medium">
          Your RERA agent number
          <input name="rera_number" maxLength={80} defaultValue={site?.rera_number ?? ''} className={`${field} h-10`} />
        </label>
      </div>

      <div className="grid gap-5 border-t pt-5 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          Name of the agent
          <input name="agent_name" maxLength={80} defaultValue={site?.agent_name ?? ''} className={`${field} h-10`} />
        </label>
        <label className="block text-sm font-medium">
          Working here since
          <input name="agent_since" inputMode="numeric" maxLength={4} defaultValue={site?.agent_since ?? ''} placeholder="2015" className={`${field} h-10`} />
        </label>
        <label className="block text-sm font-medium">
          Languages
          <input name="languages" maxLength={120} defaultValue={site?.languages ?? ''} placeholder="English, Hindi, Kannada" className={`${field} h-10`} />
        </label>
        <label className="block text-sm font-medium">
          Office address
          <input name="office_address" maxLength={300} defaultValue={site?.office_address ?? ''} className={`${field} h-10`} />
        </label>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          Instagram name
          <input name="instagram" maxLength={100} defaultValue={site?.instagram ?? ''} placeholder="yourname" autoCapitalize="none" className={`${field} h-10`} />
        </label>
        <label className="block text-sm font-medium">
          Colours
          <select name="theme" defaultValue={site?.theme ?? 'navy'} className={`${field} h-10`}><option value="navy">Navy and gold</option><option value="green">Green</option></select>
        </label>
      </div>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="takes_owners" defaultChecked={site?.takes_owners ?? true} className="mt-0.5 size-5 accent-[var(--action)]" />
        <span><span className="block font-medium">Let owners ask me to sell or let their home</span><span className="block text-muted-foreground">Adds a page with a form. Their requests appear under Owners.</span></span>
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving…' : 'Save website'}
        </Button>
        {state.message ? (
          <p role="status" className={`text-sm font-medium ${state.ok ? '' : 'text-destructive'}`}>
            {state.message}
          </p>
        ) : null}
      </div>
    </form>
  )
}
