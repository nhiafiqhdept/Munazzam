import type { Request, Response } from 'express';
import app from '../server';

export default function handler(req: Request, res: Response) {
  try {
    return app(req, res);
  } catch (err: any) {
    console.error('[VERCEL API HANDLER ERROR]', err);
    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        error: 'SERVER_EXCEPTION',
        message: err?.message || 'An unexpected server error occurred.',
      });
    }
  }
}
