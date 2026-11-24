import { describe, expect, it } from 'vitest';
import { compareTriaged, TriageInput, triageReport } from './report-triage';

const input = (data: Partial<TriageInput> = {}): TriageInput => ({
  reason: 'WRONG_INFO',
  description: 'Giá trong tin khác giá chủ trọ báo.',
  listing: { status: 'PUBLISHED', aiTrustScore: 90, aiFlags: [], isVerified: false },
  otherPendingReporters: 0,
  posterUpheldReports: 0,
  reporterRejected: 0,
  reporterUpheld: 0,
  ...data,
});

describe('report triage', () => {
  it('keeps an ordinary single report at low priority', () => {
    const triage = triageReport(input());
    expect(triage.priority).toBe('LOW');
    expect(triage.suggestion).toContain('Đối chiếu giá');
  });

  it('puts a fraud report that mentions lost money at the top, with or without accents', () => {
    for (const description of ['Chủ trọ bắt chuyển khoản trước rồi chặn số, tôi mất cọc 2 triệu', 'da chuyen khoan 2tr roi bi chan zalo']) {
      const triage = triageReport(input({ reason: 'FAKE_LISTING', description }));
      expect(triage.priority).toBe('HIGH');
      expect(triage.reasons[0]).toContain('chuyển tiền');
    }
  });

  it('raises priority when several people report the same listing', () => {
    expect(triageReport(input({ otherPendingReporters: 1 })).priority).toBe('LOW');
    const triage = triageReport(input({ reason: 'ALREADY_RENTED', otherPendingReporters: 2 }));
    expect(triage.priority).toBe('MEDIUM');
    expect(triage.reasons.join(' ')).toContain('2 người khác');
  });

  it('counts the poster history and a low trust score', () => {
    const triage = triageReport(input({ reason: 'FAKE_PHOTOS', posterUpheldReports: 2, listing: { status: 'PUBLISHED', aiTrustScore: 62 } }));
    expect(triage.score).toBe(25 + 20 + 10);
    expect(triage.priority).toBe('MEDIUM');
  });

  it('lowers priority for a verified listing, but never for a fraud report', () => {
    const verified = { status: 'PUBLISHED' as const, aiTrustScore: 95, isVerified: true };
    expect(triageReport(input({ listing: verified })).score).toBe(5);
    expect(triageReport(input({ reason: 'FAKE_LISTING', listing: verified })).score).toBe(40);
  });

  it('treats any report that mentions a deposit or fraud as fraud-like, whatever reason was picked', () => {
    const triage = triageReport(
      input({ description: 'Nghi ngờ lừa đảo, yêu cầu chuyển khoản tiền cọc trước khi xem phòng', listing: { status: 'PUBLISHED', isVerified: true } }),
    );
    expect(triage.priority).toBe('MEDIUM');
    expect(triage.reasons.join(' ')).not.toContain('xác thực');
  });

  it('lowers priority for a reporter whose earlier reports were all dismissed', () => {
    const triage = triageReport(input({ reason: 'FAKE_LISTING', reporterRejected: 3 }));
    expect(triage.score).toBe(25);
    expect(triageReport(input({ reason: 'FAKE_LISTING', reporterRejected: 3, reporterUpheld: 1 })).score).toBe(40);
    expect(triage.reasons.join(' ')).toContain('đều bị bác bỏ');
  });

  it('agrees with the duplicate flag set at moderation time', () => {
    const triage = triageReport(input({ reason: 'DUPLICATED', listing: { status: 'PUBLISHED', aiFlags: ['DUPLICATE_SUSPECTED'] } }));
    expect(triage.score).toBe(25);
  });

  it('marks reports about a listing that is no longer shown as low priority', () => {
    const triage = triageReport(input({ reason: 'FAKE_LISTING', description: 'bị lừa mất cọc', listing: { status: 'HIDDEN' } }));
    expect(triage.priority).toBe('LOW');
    expect(triage.reasons[0]).toBe('Tin đã không còn hiển thị trên sàn');
    expect(triage.suggestion).toContain('đóng khiếu nại');
  });

  it('orders the queue by priority, then score, then waiting time', () => {
    const at = (day: number) => new Date(2026, 10, day);
    const rows = [
      { id: 'low', triage: triageReport(input()), createdAt: at(1) },
      { id: 'high', triage: triageReport(input({ reason: 'FAKE_LISTING', description: 'bị lừa' })), createdAt: at(20) },
      { id: 'medium-new', triage: triageReport(input({ reason: 'FAKE_LISTING' })), createdAt: at(10) },
      { id: 'medium-old', triage: triageReport(input({ reason: 'FAKE_LISTING' })), createdAt: at(5) },
    ];
    expect(rows.sort(compareTriaged).map((row) => row.id)).toEqual(['high', 'medium-old', 'medium-new', 'low']);
  });
});
