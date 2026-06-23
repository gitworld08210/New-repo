import type { ServiceName } from '@social/shared';

/**
 * analytics-service — scaffold entry point.
 *
 * Full behavior (event consumers, aggregate metrics, insights endpoints,
 * engagement-rate computation, export) is implemented in later tasks
 * (tasks.md task 22).
 */
const SERVICE_NAME: ServiceName = 'analytics-service';
const PORT = Number(process.env.PORT ?? 3013);

export async function bootstrap(): Promise<void> {
  // eslint-disable-next-line no-console
  console.warn(`[${SERVICE_NAME}] scaffold bootstrap on port ${PORT} — not yet implemented`);
}

if (require.main === module) {
  void bootstrap();
}
