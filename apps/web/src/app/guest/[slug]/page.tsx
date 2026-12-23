import { notFound } from 'next/navigation';
import GuestPlayer from '@/components/guest-player';
export default async function GuestLesson({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z][a-z0-9-]*$/.test(slug)) notFound();
  return <GuestPlayer slug={slug} />;
}
