import { connectToDatabase, disconnectFromDatabase } from '@/lib/mongoose';
import Blog from '@/models/blog';

/**
 * One-time data fix for posts created before `publishedAt` existed.
 * Published posts inherit their creation time; drafts have the field cleared.
 */
const main = async (): Promise<void> => {
  await connectToDatabase();

  try {
    const published = await Blog.collection.updateMany(
      {
        status: 'published',
        $or: [{ publishedAt: { $exists: false } }, { publishedAt: null }],
      },
      [
        {
          $set: {
            publishedAt: {
              $ifNull: ['$createdAt', { $ifNull: ['$updatedAt', new Date()] }],
            },
          },
        },
      ],
    );

    const drafts = await Blog.collection.updateMany(
      { status: 'draft', publishedAt: { $exists: true, $ne: null } },
      { $unset: { publishedAt: '' } },
    );

    console.log(
      `Blog timestamp migration complete: ${published.modifiedCount} published, ${drafts.modifiedCount} drafts cleared.`,
    );
  } finally {
    await disconnectFromDatabase();
  }
};

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
