import { Controller, All, Req, Res } from '@nestjs/common';
import { Request, Response } from 'express';

/**
 * Service routing map
 */
const SERVICE_ROUTES: Record<string, string> = {
  '/auth': `http://localhost:${process.env.AUTH_SERVICE_PORT || 3002}`,
  '/users': `http://localhost:${process.env.USER_SERVICE_PORT || 3003}`,
  '/posts': `http://localhost:${process.env.CONTENT_SERVICE_PORT || 3005}`,
  '/feed': `http://localhost:${process.env.FEED_SERVICE_PORT || 3006}`,
  '/conversations': `http://localhost:${process.env.MESSAGING_SERVICE_PORT || 3008}`,
  '/reels': `http://localhost:${process.env.REELS_SERVICE_PORT || 3009}`,
  '/stories': `http://localhost:${process.env.STORIES_SERVICE_PORT || 3010}`,
  '/notifications': `http://localhost:${process.env.NOTIFICATION_SERVICE_PORT || 3011}`,
  '/search': `http://localhost:${process.env.SEARCH_SERVICE_PORT || 3012}`,
};

@Controller()
export class GatewayController {
  @All('*')
  async proxy(@Req() req: Request, @Res() res: Response) {
    const path = req.path;
    let targetUrl: string | undefined;

    // Find matching route prefix
    for (const [prefix, url] of Object.entries(SERVICE_ROUTES)) {
      if (path.startsWith(prefix)) {
        targetUrl = url;
        break;
      }
    }

    if (!targetUrl) {
      return res.status(404).json({ error: { message: 'Route not found', code: 'ROUTE_NOT_FOUND' } });
    }

    // In production, this would proxy the request to the target service
    // For now, return routing information
    return res.status(502).json({
      error: { message: 'Service proxy not configured for direct calls', code: 'PROXY_NOT_READY' },
      debug: { targetUrl, path },
    });
  }
}
