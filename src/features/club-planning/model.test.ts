import { describe, it, expect } from 'vitest';
import { conflicts, mondayOf, addDays, stockholmToday, formatTime, parseTime, areaLabel, draftError } from './model';
import { courseCopy } from './api';
import { parseCourseJson } from '@/features/course-planner-v2/importJson';
const base = { id: 'one', resource_id: 'hall-a', day: '2026-12-15', start_min: 1080, end_min: 1140, area_mask: 1 };
describe('Club planning boundaries', () => {
  it('detects partial, enclosing and whole-area collisions, without self-collisions', () => {
    expect(conflicts(base, { ...base, id: 'two', start_min: 1135, end_min: 1200 })).toBe(true);
    expect(conflicts(base, { ...base, id: 'two', start_min: 1000, end_min: 1200, area_mask: 3 })).toBe(true);
    expect(conflicts(base, base)).toBe(false);
  });
  it('allows adjacent sessions, disjoint parts, different halls and dates', () => {
    for (const change of [{ start_min: 1140, end_min: 1200 }, { start_min: 1020, end_min: 1080 }, { area_mask: 2 }, { resource_id: 'hall-b' }, { day: '2026-12-16' }]) expect(conflicts(base, { ...base, id: 'two', ...change })).toBe(false);
  });
  it('uses Stockholm today but timezone-free weeks through DST and year changes', () => {
    expect(stockholmToday(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01');
    expect(mondayOf('2027-01-03')).toBe('2026-12-28');
    expect(mondayOf('2026-12-14')).toBe('2026-12-14');
    expect(addDays('2026-03-23', 7)).toBe('2026-03-30');
    expect(addDays('2026-10-19', 7)).toBe('2026-10-26');
  });
  it('validates five-minute intervals, partial areas and midnight end', () => {
    const resource = { id: 'hall-a', name: 'A', kind: 'hall' as const, zones: 2 as const, revision: 1 };
    const draft = { ...base, title: 'Pass', note: '', group_id: null, saved_course_id: null };
    expect(draftError(draft, resource)).toBeNull();
    expect(draftError({ ...draft, start_min: 1380, end_min: 1440 }, resource)).toBeNull();
    for (const change of [{ area_mask: 0 }, { area_mask: 4 }, { end_min: 1080 }, { start_min: 1081 }, { start_min: 0, end_min: 1440 }, { day: '2026-02-30' }]) expect(draftError({ ...draft, ...change }, resource)).toBeTruthy();
    expect(formatTime(1440)).toBe('24:00');
    expect(parseTime('24:00')).toBe(1440);
    expect(parseTime('24:10')).toBeNaN();
    expect(areaLabel(3, 2)).toBe('Hela ytan');
    expect(areaLabel(5, 4)).toBe('Del 1 + 3');
  });
});
describe('Club course copy contract', () => {
  it('opens the actual sanitized saved course with Unicode, obstacle ids and exercises intact', () => {
    const raw = { version: 2, name: 'Övning i hallen 🐕', sport: 'agility', sizeClass: 'L', arenaWidthM: 30, arenaHeightM: 20, obstacles: [{ id: 'one', type: 'jump', x: 4, y: 5, rotation: 20 }], exercises: [{ id: 'ex', name: 'Hopp', steps: ['one'] }], unexpected: 'do not copy' };
    const copy = courseCopy(raw);
    expect(copy.href).toMatch(/^\/banplanerare\?bana=/);
    const encoded = copy.href!.split('=')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = new TextDecoder().decode(Uint8Array.from(atob(encoded), c => c.charCodeAt(0)));
    expect(json).not.toContain('unexpected');
    const parsed = parseCourseJson(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) { expect(parsed.course.name).toBe(raw.name); expect(parsed.course.obstacles[0].id).toBe('one'); expect(parsed.course.exercises?.[0].steps).toEqual(['one']); }
  });
  it('rejects invalid source instead of fabricating a course', () => { expect(() => courseCopy(null)).toThrow(); });
});
