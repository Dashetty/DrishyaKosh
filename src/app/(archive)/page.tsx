import { ArchiveHome } from '@/components/ArchiveHome';
import { getPublicArchive } from '@/lib/server/archive';

export default async function HomePage() {
  const { categories, videos } = await getPublicArchive();

  return <ArchiveHome categories={categories} videos={videos} />;
}
