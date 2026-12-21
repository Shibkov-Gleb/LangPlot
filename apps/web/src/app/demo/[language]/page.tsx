import { Language } from '@langplot/shared';
import { notFound } from 'next/navigation';
import { StorySample } from '@/components/story-sample';
export const dynamicParams = false;
export function generateStaticParams() {
  return Language.options.map((language) => ({ language }));
}
export default async function DemoPage({ params }: { params: Promise<{ language: string }> }) {
  const result = Language.safeParse((await params).language);
  if (!result.success) notFound();
  return <StorySample language={result.data} key={result.data} />;
}
