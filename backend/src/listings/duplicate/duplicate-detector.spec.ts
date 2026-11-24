import { describe, expect, it } from 'vitest';
import { decideModerationOutcome } from '../listing-moderation.policy';
import { applyDuplicateFinding } from './duplicate-detection.service';
import { describeDuplicates, DuplicateCandidate, DUPLICATE_FLAG, findDuplicates, textSimilarity } from './duplicate-detector';

const DESCRIPTION =
  'Phòng trọ khép kín 25m2 gần Đại học Công nghiệp, có máy lạnh, máy giặt chung, wifi miễn phí, giờ giấc tự do, không chung chủ, có chỗ để xe rộng rãi và camera an ninh 24/7.';
const OTHER_DESCRIPTION =
  'Căn hộ mini mới xây tại Quận 7, đầy đủ nội thất gồm giường, tủ lạnh, bếp từ; thang máy, bảo vệ, gần Lotte Mart và Đại học Tôn Đức Thắng, phù hợp cho người đi làm.';

const base: DuplicateCandidate = {
  id: 'existing',
  posterId: 'owner-a',
  roomId: 'room-a',
  title: 'Phòng trọ khép kín gần IUH',
  description: DESCRIPTION,
  rentalPrice: 3_200_000,
  area: 25,
  latitude: 10.8222,
  longitude: 106.6868,
  imageUrls: ['https://img/a1.jpg', 'https://img/a2.jpg'],
};
const subject = (data: Partial<DuplicateCandidate> = {}) => ({ ...base, id: undefined, roomId: 'room-new', imageUrls: [], ...data });

describe('text similarity', () => {
  it('ignores accents, case and punctuation', () => {
    expect(textSimilarity(DESCRIPTION, DESCRIPTION.toUpperCase().replace(/,/g, ' -'))).toBe(1);
    expect(textSimilarity('Phòng có máy lạnh, gần chợ Gò Vấp', 'phong co may lanh gan cho go vap')).toBe(1);
  });

  it('is low for unrelated descriptions', () => {
    expect(textSimilarity(DESCRIPTION, OTHER_DESCRIPTION)).toBeLessThan(0.1);
  });
});

describe('duplicate detection', () => {
  it('flags a second listing for a room that already has an active one', () => {
    const [match] = findDuplicates(subject({ roomId: 'room-a', description: 'Nội dung khác hẳn.' }), [base]);
    expect(match.kind).toBe('SAME_ROOM');
  });

  it('flags the same owner reposting identical content at the same price', () => {
    const [match] = findDuplicates(subject(), [base]);
    expect(match.kind).toBe('REPOSTED_CONTENT');
    expect(match.similarity).toBeGreaterThanOrEqual(0.85);
  });

  it('does not flag an owner posting other rooms of the same block at a different price or size', () => {
    expect(findDuplicates(subject({ rentalPrice: 3_800_000 }), [base])).toEqual([]);
    expect(findDuplicates(subject({ area: 32 }), [base])).toEqual([]);
  });

  it('flags another account copying the description, even at a different price and place', () => {
    const [match] = findDuplicates(
      subject({ posterId: 'owner-b', rentalPrice: 2_500_000, latitude: 10.7, longitude: 106.7, title: 'Phòng đẹp giá rẻ' }),
      [base],
    );
    expect(match.kind).toBe('COPIED_CONTENT');
    expect(match.reasons.join(' ')).toContain('Nội dung giống');
  });

  it('flags another account reusing the photos at the same place', () => {
    const [match] = findDuplicates(
      subject({ posterId: 'owner-b', description: OTHER_DESCRIPTION, imageUrls: ['https://img/a2.jpg'] }),
      [base],
    );
    expect(match.kind).toBe('COPIED_CONTENT');
    expect(match.reasons).toContain('Dùng chung 1 ảnh');
  });

  it('does not flag different accounts that merely share a location and a price', () => {
    expect(findDuplicates(subject({ posterId: 'owner-b', description: OTHER_DESCRIPTION }), [base])).toEqual([]);
  });

  it('does not conclude anything from very short descriptions', () => {
    const short = { description: 'Phòng đẹp, giá rẻ.', title: 'Cho thuê phòng' };
    expect(findDuplicates(subject({ posterId: 'owner-b', ...short }), [{ ...base, ...short }])).toEqual([]);
  });

  it('skips the listing itself when an edit is checked', () => {
    expect(findDuplicates({ ...base }, [base])).toEqual([]);
  });

  it('lists the strongest evidence first and caps the result', () => {
    const copies = Array.from({ length: 5 }, (_, index) => ({ ...base, id: `copy-${index}`, posterId: `other-${index}`, roomId: `r-${index}` }));
    const matches = findDuplicates(subject({ roomId: 'room-a' }), [...copies, base]);
    expect(matches).toHaveLength(3);
    expect(matches[0].kind).toBe('SAME_ROOM');
  });
});

describe('duplicate finding in the moderation result', () => {
  const clean = { trustScore: 92, riskLevel: 'LOW' as const, flags: [], summary: 'Tin hợp lệ.', autoReject: false, rejectionReason: null, needsManualReview: false };

  it('sends a clean listing to manual review instead of rejecting it', () => {
    const matches = findDuplicates(subject(), [base]);
    const result = applyDuplicateFinding(clean, matches);
    expect(result.flags).toEqual([DUPLICATE_FLAG]);
    expect(result.trustScore).toBe(92);
    expect(result.summary).toContain('Nghi trùng với 1 tin');
    expect(decideModerationOutcome(result)).toBe('PENDING');
  });

  it('leaves the result untouched when nothing matches, and never rescues a rejected listing', () => {
    expect(applyDuplicateFinding(clean, [])).toBe(clean);
    const rejected = { ...clean, trustScore: 5, autoReject: true, flags: ['FRAUD_SCAM'] };
    expect(decideModerationOutcome(applyDuplicateFinding(rejected, findDuplicates(subject(), [base])))).toBe('REJECTED');
  });

  it('writes a note an administrator can act on', () => {
    expect(describeDuplicates(findDuplicates(subject(), [base]))).toContain('"Phòng trọ khép kín gần IUH"');
    expect(describeDuplicates([])).toBe('');
  });
});
