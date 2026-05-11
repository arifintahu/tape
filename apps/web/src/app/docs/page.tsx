import { SDKView } from '@/components/SDKView';

export const dynamic = 'force-dynamic';

export default function DocsPage() {
  return (
    <div style={{ minHeight: '100vh', background: '#0E0B07' }}>
      <SDKView />
    </div>
  );
}
