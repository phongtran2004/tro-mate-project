import type { Request } from 'express';

/** Header chứa mã thiết bị ẩn danh do trình duyệt tự sinh (UUID v4). Không chứa thông tin cá nhân. */
export const VISITOR_ID_HEADER = 'x-visitor-id';

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Chủ thể của một hành vi: tài khoản đã đăng nhập, khách vãng lai, hoặc cả hai
 * (người vừa đăng nhập trên thiết bị đã có lịch sử ẩn danh).
 */
export interface Actor {
  userId?: string;
  visitorId?: string;
}

export function readVisitorId(req: Pick<Request, 'headers'>): string | undefined {
  const raw = req.headers[VISITOR_ID_HEADER];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' && UUID_V4.test(value)
    ? value.toLowerCase()
    : undefined;
}

export function hasIdentity(actor: Actor): boolean {
  return Boolean(actor.userId || actor.visitorId);
}

/**
 * Điều kiện Prisma chọn các dòng thuộc về chủ thể. Khi có cả hai định danh thì lấy cả lịch sử của tài
 * khoản lẫn lịch sử ẩn danh chưa kịp gộp của thiết bị này.
 */
export function actorWhere(actor: Actor) {
  const or: Array<{ userId: string } | { visitorId: string; userId: null }> = [];
  if (actor.userId) or.push({ userId: actor.userId });
  if (actor.visitorId) or.push({ visitorId: actor.visitorId, userId: null });
  return { OR: or };
}
