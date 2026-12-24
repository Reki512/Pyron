import { NewPassword } from '@/components/new-password';
export const metadata = { title: 'Nové heslo', referrer: 'no-referrer' as const };
export default function Page() { return <div className="card"><div className="brand"><img src="/brand/mark.svg" alt="" /><span>Pyron</span></div><NewPassword /></div>; }
