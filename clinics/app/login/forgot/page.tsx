import { ForgotForm } from '@/components/auth/forgot-form'
import { LoginShell } from '@/components/auth/login-shell'

export const metadata = { title: 'Forgot password' }

export default function ForgotPage() {
  return (
    <LoginShell>
      <ForgotForm />
    </LoginShell>
  )
}
