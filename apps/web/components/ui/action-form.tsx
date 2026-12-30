'use client'

import { startTransition, type ComponentProps } from 'react'

/** A form for useActionState that keeps what was typed. React empties a plain <form action> after every save, also after an error. */
export function ActionForm({
  action,
  ...props
}: Omit<ComponentProps<'form'>, 'action' | 'onSubmit'> & { action: (data: FormData) => void }) {
  return (
    <form
      {...props}
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        startTransition(() => action(data))
      }}
    />
  )
}
