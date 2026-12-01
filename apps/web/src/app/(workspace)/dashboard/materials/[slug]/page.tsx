import { TheoryPage } from '@/components/theory-page';
export default async function Page({ params,searchParams }: { params: Promise<{ slug: string }>;searchParams:Promise<{playId?:string}> }) {
  const { slug } = await params;
  const{playId}=await searchParams;
  return <TheoryPage slug={slug} playId={typeof playId==='string'?playId:undefined} />;
}
