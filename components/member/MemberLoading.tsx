// components/member/MemberLoading.tsx
// Shown by member screens while the auth store is confirming the session
// (so a tool never flashes to a signed-out visitor before the gate redirects
// them to /login). BrandLoader carries role="status" and a "Loading" label,
// and stops its motion under prefers-reduced-motion.
import { BrandLoader } from '@/components/ui/BrandLoader';

export function MemberLoading() {
  return (
    <div className="member-loading">
      <BrandLoader size={56} />
    </div>
  );
}
