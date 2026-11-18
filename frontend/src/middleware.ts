import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const role = request.cookies.get('tromate_role')?.value;

  // 1. Nếu là ADMIN mà truy cập Trang chủ ('/') -> Tự động chuyển ngay sang Cổng Quản trị ('/admin')
  if (request.nextUrl.pathname === '/' && role === 'ADMIN') {
    return NextResponse.redirect(new URL('/admin', request.url));
  }

  // 2. Chặn từ tầng Server/Edge khi truy cập /admin nếu role rõ ràng KHÔNG PHẢI ADMIN (ví dụ USER, LANDLORD)
  if (request.nextUrl.pathname.startsWith('/admin')) {
    if (role && role !== 'ADMIN') {
      const url = new URL('/', request.url);
      url.searchParams.set('unauthorized', '1');
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/admin', '/admin/:path*'],
};
