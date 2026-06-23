import type { ServiceName } from '@social/shared';

/**
 * moderation-service — scaffold entry point.
 *
 * Full behavior (reporting/ticket queue, automated analysis + auto-hide,
 * actions/strikes/bans/appeals, analytics) is implemented in later tasks
 * (tasks.md task 21).
 */
const SERVICE_NAME: ServiceName = 'moderation-service';
const PORT = Number(process.env.PORT ?? 3012);

export async function bootstrap(): Promise<void> {
  // eslint-disable-next-line no-console
  console.warn(`[${SERVICE_NAME}] scaffold bootstrap on port ${PORT} — not yet implemented`);
}

if (require.main === module) {
  void bootstrap();
}
