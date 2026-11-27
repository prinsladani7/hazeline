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

  it('GET /api/locations/presets returns Indian winter smog watchlist only', async () => {
    const res = await request(app).get('/api/locations/presets');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.locations)).toBe(true);
    expect(res.body.locations.length).toBeGreaterThanOrEqual(8);
    expect(
      res.body.locations.every((loc: { country: string }) => loc.country === 'India'),
    ).toBe(true);
  });

  it('GET /api/locations/reverse matches Indian coordinates and guards outside India', async () => {
    const ahmedabad = await request(app).get(
      '/api/locations/reverse?lat=23.0225&lon=72.5714',
    );
    expect(ahmedabad.status).toBe(200);
    expect(ahmedabad.body.insideIndia).toBe(true);
    expect(ahmedabad.body.location.country).toBe('India');

    const outside = await request(app).get(
      '/api/locations/reverse?lat=51.5072&lon=-0.1276',
    );
    expect(outside.status).toBe(200);
    expect(outside.body.insideIndia).toBe(false);
    expect(outside.body.location.name).toBe('New Delhi');

    const ipRes = await request(app).get('/api/locations/ip');
    expect(ipRes.status).toBe(200);
    expect(ipRes.body.location.country).toBe('India');
    expect(typeof ipRes.body.note).toBe('string');
  });

  it('GET /api/timeline returns past 7 days, past 30 days, next 7 days with predicted PM2.5, and hourlyByDate', async () => {
    const res = await request(app).get(
      '/api/timeline?lat=28.6139&lon=77.209&name=New%20Delhi',
    );
    expect(res.status).toBe(200);
    expect(res.body.past7Days.length).toBe(7);
    expect(res.body.past30Days.length).toBeGreaterThanOrEqual(28);
    expect(res.body.next7Days.length).toBe(7);
    expect(
      res.body.next7Days.every(
        (d: { avgPm25: number | null; usAqi: number | null }) =>
          typeof d.avgPm25 === 'number' && typeof d.usAqi === 'number',
      ),
    ).toBe(true);
    expect(res.body.hourlyByDate).toBeDefined();
    const firstDate = res.body.next7Days[0].date;
    expect(res.body.hourlyByDate[firstDate].length).toBeGreaterThanOrEqual(24);
    expect(res.body.nextWeekOutlook.headline).toBeTruthy();

    // Verify daily & hourly records were persisted in DB store
    const dbStatus = await request(app).get('/api/database/status');
    expect(dbStatus.status).toBe(200);
    expect(dbStatus.body.storedDailyRows).toBeGreaterThanOrEqual(30);
    expect(dbStatus.body.storedHourlyRows).toBeGreaterThanOrEqual(700);

    const dbHist = await request(app).get(
      '/api/database/history?lat=28.6139&lon=77.209&name=New%20Delhi',
    );
    expect(dbHist.status).toBe(200);
    expect(dbHist.body.daily.length).toBeGreaterThanOrEqual(30);
    expect(dbHist.body.hourly.length).toBeGreaterThanOrEqual(700);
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
    expect(ok.body.hourly.length).toBeGreaterThanOrEqual(24);
    expect(ok.body.currentHourIndex).toBeGreaterThanOrEqual(1);
    expect(ok.body.current.time).toBe(
      ok.body.hourly[ok.body.currentHourIndex].time,
    );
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
          name: 'Mumbai',
          country: 'India',
          latitude: 19.076,
          longitude: 72.8777,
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

  it('returns structured 400/404 JSON for invalid payloads, coordinates, malformed JSON, and unknown API routes', async () => {
    const badReverse = await request(app).get('/api/locations/reverse?lat=abc&lon=77');
    expect(badReverse.status).toBe(400);
    expect(badReverse.body.error).toBeTruthy();

    const emptyReverse = await request(app).get('/api/locations/reverse?lat=&lon=77');
    expect(emptyReverse.status).toBe(400);

    const badTimeline = await request(app).get('/api/timeline?lat=120&lon=77');
    expect(badTimeline.status).toBe(400);

    const badPlan = await request(app).post('/api/plan').send({ bad: true });
    expect(badPlan.status).toBe(400);
    expect(badPlan.body.error).toBe('Invalid plan request payload');

    const shortChat = await request(app).post('/api/assistant/chat').send({
      question: '?',
      location: { name: 'New Delhi', country: 'India', latitude: 28.61, longitude: 77.21 },
      profile: DEFAULT_HOUSEHOLD_PROFILE,
    });
    expect(shortChat.status).toBe(400);

    const malformedJson = await request(app)
      .post('/api/plan')
      .set('Content-Type', 'application/json')
      .send('{"broken":');
    expect(malformedJson.status).toBe(400);
    expect(malformedJson.body.error).toContain('Malformed JSON');

    const unknownApi = await request(app).get('/api/nonexistent-endpoint');
    expect(unknownApi.status).toBe(404);
    expect(unknownApi.body.error).toBe('API endpoint not found.');
  });

  it('falls back gracefully with fallbackReason when an invalid Gemini key header is supplied', async () => {
    const res = await request(app)
      .post('/api/plan')
      .set('x-gemini-api-key', 'invalid-test-key-000')
      .send({
        location: { name: 'New Delhi', country: 'India', latitude: 28.61, longitude: 77.21 },
        profile: DEFAULT_HOUSEHOLD_PROFILE,
        adoptedActionIds: [],
      });

    expect(res.status).toBe(200);
    expect(res.body.synthesis.mode).toBe('deterministic');
    expect(res.body.synthesis.fallbackReason).toBeTruthy();
  });
});

