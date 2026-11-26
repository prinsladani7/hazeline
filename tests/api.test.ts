import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../server/index.js';
import { DEFAULT_HOUSEHOLD_PROFILE } from '@shared/impactEngine';

const app = createApp();

describe('HazeLine Express API endpoints', () => {
  it('GET /api/health returns service status and GenAI capabilities', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.genai).toBeDefined();
    expect(res.body.genai.supportsSessionKeyHeader).toBe(true);
  });

  it('GET /api/locations/presets returns winter smog watchlist', async () => {
    const res = await request(app).get('/api/locations/presets');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.locations)).toBe(true);
    expect(res.body.locations.length).toBeGreaterThanOrEqual(5);
  });

  it('GET /api/air-quality validates coordinates and returns snapshot', async () => {
    const bad = await request(app).get('/api/air-quality?lat=999&lon=0');
    expect(bad.status).toBe(400);

    const ok = await request(app).get(
      '/api/air-quality?lat=28.61&lon=77.21&name=New%20Delhi&country=India',
    );
    expect(ok.status).toBe(200);
    expect(ok.body.location.name).toBe('New Delhi');
    expect(typeof ok.body.current.pm25).toBe('number');
    expect(Array.isArray(ok.body.hourly)).toBe(true);
    expect(ok.body.hourly.length).toBeGreaterThan(0);
  });

  it('POST /api/plan returns exposure audit, ledger, recommendations, and synthesis', async () => {
    const res = await request(app)
      .post('/api/plan')
      .send({
        location: {
          name: 'Salt Lake City',
          country: 'United States',
          latitude: 40.7608,
          longitude: -111.891,
        },
        profile: DEFAULT_HOUSEHOLD_PROFILE,
        adoptedActionIds: ['diy_corsi_rosenthal', 'trip_chaining_no_idle'],
      });

    expect(res.status).toBe(200);
    expect(res.body.audit.totalCadrCfm).toBeGreaterThan(400);
    expect(res.body.ledger.adoptedCount).toBe(2);
    expect(Array.isArray(res.body.recommendations)).toBe(true);
    expect(res.body.synthesis.headline).toBeTruthy();
    expect(Array.isArray(res.body.synthesis.dailySchedule)).toBe(true);
  });

  it('POST /api/assistant/chat returns grounded response and takeaways', async () => {
    const res = await request(app)
      .post('/api/assistant/chat')
      .send({
        question: 'When should we open windows today?',
        location: {
          name: 'Milan',
          country: 'Italy',
          latitude: 45.4642,
          longitude: 9.19,
        },
        profile: DEFAULT_HOUSEHOLD_PROFILE,
        adoptedActionIds: [],
        history: [],
      });

    expect(res.status).toBe(200);
    expect(typeof res.body.answer).toBe('string');
    expect(Array.isArray(res.body.keyTakeaways)).toBe(true);
    expect(typeof res.body.quantifiedImpact).toBe('string');
  });
});

