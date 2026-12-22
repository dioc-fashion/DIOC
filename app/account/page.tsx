import type { Metadata } from 'next';
import { AccountDashboard } from '@/components/AccountDashboard';

export const metadata: Metadata = {
  title: 'My DIOC',
  description: 'View your saved bag and wishlist and reach the DIOC client-care team for personal order assistance.',
  alternates: { canonical: '/account' },
};

export default function Account() {
  return (
    <main className="simple-page account-page">
      <p className="eyebrow">My DIOC</p>
      <h1>Private client care.</h1>
      <p className="lead">
        Your bag and wishlist stay on this device, and our team is here whenever you need help with
        an order, a size or a piece you have seen.
      </p>
      <AccountDashboard />
    </main>
  );
}
