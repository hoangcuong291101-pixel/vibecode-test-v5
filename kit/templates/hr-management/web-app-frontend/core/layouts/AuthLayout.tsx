import type { ReactNode } from 'react';
import { Calendar, Check, ListChecks, UserPlus } from 'lucide-react';
import { appName } from '../app-config';
import { getAuthBrand } from '../hooks';
import type { AuthBrandBenefit } from '../hooks';

type AuthLayoutProps = {
  title: string;
  subtitle?: string;
  children: ReactNode;
};

const DEFAULT_HEADLINE = 'Việc của cả nhóm, gọn trong một danh sách';
const DEFAULT_BENEFITS: AuthBrandBenefit[] = [
  { icon: Calendar, text: 'Giao việc và đặt hạn cho từng người' },
  { icon: ListChecks, text: 'Ai cũng thấy ngay việc của mình hôm nay' },
  { icon: UserPlus, text: 'Mời đồng nghiệp bằng tên đăng nhập' },
];

// Full-screen split (images/20-login-split.jpg): solid primary panel with a wavy edge on the left, the form on the right.
// On phones the panel moves to the top, shrinks, and its edge becomes a wave along the bottom.
export default function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  const brand = getAuthBrand();
  const BrandIcon = brand?.icon ?? ListChecks;
  const headline = brand?.headline ?? DEFAULT_HEADLINE;
  const benefits = brand?.benefits ?? DEFAULT_BENEFITS;

  return (
    <div className="min-h-dvh">
      <div className="grid min-h-dvh w-full grid-rows-[auto_1fr] overflow-clip bg-surface md:grid-cols-[5fr_7fr] md:grid-rows-1">
        <section data-test="auth-brand" className="relative flex min-h-[200px] flex-col gap-4 bg-primary p-6 pb-12 text-primary-foreground md:min-h-0 md:gap-12 md:p-12 md:pr-20">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-card bg-on-primary text-primary">
              <BrandIcon className="size-6" aria-hidden={true} />
            </span>
            <span className="text-2xl leading-8 font-semibold">{appName}</span>
          </div>
          <div className="md:my-auto">
            <h2 className="text-xl leading-7 font-semibold md:text-[28px] md:leading-9">{headline}</h2>
            <ul className="mt-8 hidden flex-col gap-4 md:flex">
              {benefits.map(({ icon: Icon, text }) => {
                const ItemIcon = Icon ?? Check;
                return (
                  <li key={text} className="flex items-start gap-3 text-base leading-6">
                    <ItemIcon className="mt-0.5 size-5 shrink-0" aria-hidden={true} />
                    <span>{text}</span>
                  </li>
                );
              })}
            </ul>
          </div>
          <svg className="absolute top-0 -right-px hidden h-full w-16 fill-surface md:block" viewBox="0 0 64 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M64 0H40C14 10 4 22 20 34C34 46 8 58 16 72C22 84 34 92 26 100H64Z" />
          </svg>
          <svg className="absolute -bottom-px left-0 block h-8 w-full fill-surface md:hidden" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 24V14C10 4 20 6 28 12C38 18 46 8 58 6C72 4 80 14 90 10C94 8 98 6 100 4V24Z" />
          </svg>
        </section>
        <main className="flex items-start justify-center p-6 pb-16 md:items-center md:p-12">
          <div className="w-full max-w-[400px]">
            <h1 data-test="auth-title" className="text-[28px] leading-9 font-semibold text-foreground">{title}</h1>
            {subtitle && <p className="mt-2 text-muted-foreground">{subtitle}</p>}
            <div className="mt-6">{children}</div>
          </div>
        </main>
      </div>
    </div>
  );
}
