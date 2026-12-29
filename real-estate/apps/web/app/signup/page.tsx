import { JoinForm } from '@/components/auth/join-form'
import { LoginShell } from '@/components/auth/login-shell'

export default function SignupPage() {
  return (
    <LoginShell>
      <JoinForm signedIn={false} />
    </LoginShell>
  )
}
