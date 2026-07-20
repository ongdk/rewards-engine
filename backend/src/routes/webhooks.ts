import { Router, type NextFunction, type Request, type Response } from 'express';
import { getAdapter, listPartnerIds } from '../adapters/index.js';
import { creditPoints } from '../services/credit.js';

export const webhooksRouter = Router();

webhooksRouter.get('/partners', (_req, res) => {
  res.json({ partners: listPartnerIds() });
});

async function handlePartnerActivity(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const partnerId = req.params.partnerId;
    if (typeof partnerId !== 'string' || !partnerId) {
      res.status(400).json({ error: 'partnerId is required' });
      return;
    }

    const adapter = getAdapter(partnerId);
    if (!adapter) {
      res.status(404).json({
        error: 'Unknown partner',
        partnerId,
        knownPartners: listPartnerIds(),
      });
      return;
    }

    const activities = adapter.parse(req.body);

    const results = [];
    for (const activity of activities) {
      results.push(await creditPoints(activity, req.body));
    }

    const anyNew = results.some((r) => r.status === 'credited');
    res.status(anyNew ? 201 : 200).json({ results });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /webhooks/partners/:partnerId/activity
 * Partner-specific ingest → adapter → shared credit path.
 */
webhooksRouter.post('/partners/:partnerId/activity', handlePartnerActivity);
