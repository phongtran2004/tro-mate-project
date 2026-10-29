import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  // Chặn ngay lập tức từ tầng Server/Edge khi truy cập /admin nếu không có quyền ADMIN
  if (request.nextUrl.pathname.startsWith('/admin')) {
    const role = request.cookies.get('tromate_role')?.value;

    if (role !== 'ADMIN') {
      const url = new URL('/', request.url);
      url.searchParams.set('unauthorized', '1');
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin', '/admin/:path*'],
};
