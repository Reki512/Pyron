import { Toaster } from '@/components/toaster';
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <main className="auth">{children}<Toaster /></main>;
}
