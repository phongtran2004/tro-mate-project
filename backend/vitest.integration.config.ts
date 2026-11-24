import { defineConfig } from 'vitest/config';
import swc from 'unplugin-swc';
import path from 'path';

/**
 * Kiểm thử tích hợp chạy trên PostgreSQL thật (cơ sở dữ liệu riêng cho kiểm thử, tên kết thúc bằng
 * "_test"), dùng để chứng minh các bất biến về tiền và vòng đời tin đăng khi có yêu cầu đồng thời -
 * điều mà kiểm thử đơn vị với Prisma giả lập không thể chứng minh.
 *
 *   TEST_DATABASE_URL=postgresql://.../tro_mate_test npm run test:integration
 */
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    root: './',
    include: ['test/integration/**/*.int-spec.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // các tệp dùng chung một cơ sở dữ liệu: chạy lần lượt để kết quả ổn định
    fileParallelism: false,
  },
  plugins: [swc.vite({ module: { type: 'es6' } })],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
});
