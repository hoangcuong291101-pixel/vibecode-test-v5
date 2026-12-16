import type { ReactNode } from 'react';
import { Clock } from 'lucide-react';

// Split sign-in layout (shared/layouts/auth-split, look from the sketch).
export default function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return <main className="auth">
    <div className="auth-brand" data-test="auth-brand">
      <div className="brand-logo"><Clock className="ico xl"/></div>
      <div className="brand-name">Chấm công</div>
      <p className="brand-lead">Lịch làm, bảng công và bảng lương</p>
    </div>
    <div className="auth-form"><div className="auth-box">
      <h2 data-test="auth-title">{title}</h2>
      {children}
    </div></div>
  </main>;
}
