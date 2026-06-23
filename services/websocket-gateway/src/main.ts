import { WsGateway } from './ws/ws.gateway';

const PORT = Number(process.env.PORT ?? 3007);

async function bootstrap(): Promise<void> {
  const gateway = new WsGateway(PORT);
  gateway.start();
  console.log(`websocket-gateway running on port ${PORT}`);

  process.on('SIGTERM', () => gateway.stop());
  process.on('SIGINT', () => gateway.stop());
}

if (require.main === module) {
  void bootstrap();
}
