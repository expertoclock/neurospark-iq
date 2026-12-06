export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== 'nodejs') {
    return;
  }

  try {
    const { initializeDatabase } = await import('@/lib/db/client');
    await initializeDatabase();
  } catch (error) {
    console.error('Database initialization failed', error);
  }
}
