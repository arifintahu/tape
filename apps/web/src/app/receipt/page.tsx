import { ReceiptFlow } from '@/components/ReceiptFlow';

export const dynamic = 'force-dynamic';

export default function ReceiptPage() {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <ReceiptFlow />
    </div>
  );
}
