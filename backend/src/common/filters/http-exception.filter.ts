import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const isHttpException = exception instanceof HttpException;
    const status = isHttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    let message: string | object = 'Hệ thống đang bận, vui lòng thử lại sau ít phút!';
    let error: string | null = null;

    const fieldTranslations: Record<string, string> = {
      currentPassword: 'Mật khẩu hiện tại',
      newPassword: 'Mật khẩu mới',
      password: 'Mật khẩu',
      confirmPassword: 'Xác nhận mật khẩu',
      email: 'Địa chỉ email',
      phoneNumber: 'Số điện thoại',
      newPhoneNumber: 'Số điện thoại mới',
      fullName: 'Họ và tên',
      otp: 'Mã xác thực OTP',
      bankAccountNumber: 'Số tài khoản ngân hàng',
      bankAccountHolder: 'Tên chủ tài khoản',
      bankCode: 'Ngân hàng thụ hưởng',
    };

    const localize = (msg: string): string => {
      if (typeof msg !== 'string') return msg;
      let text = msg;

      text = text.replace(/(\w+) must be longer than or equal to (\d+) characters/g, (_, f, n) => {
        const field = fieldTranslations[f] || f;
        return `${field} phải có tối thiểu ${n} ký tự`;
      });
      text = text.replace(/(\w+) must be shorter than or equal to (\d+) characters/g, (_, f, n) => {
        const field = fieldTranslations[f] || f;
        return `${field} không được vượt quá ${n} ký tự`;
      });
      text = text.replace(/(\w+) should not be empty/g, (_, f) => {
        const field = fieldTranslations[f] || f;
        return `Vui lòng nhập ${field.toLowerCase()}`;
      });
      text = text.replace(/(\w+) must not be empty/g, (_, f) => {
        const field = fieldTranslations[f] || f;
        return `Vui lòng nhập ${field.toLowerCase()}`;
      });
      text = text.replace(/(\w+) must be an email/g, () => 'Địa chỉ email không đúng định dạng');
      text = text.replace(/(\w+) must be a string/g, (_, f) => {
        const field = fieldTranslations[f] || f;
        return `${field} phải là chuỗi ký tự`;
      });
      text = text.replace(/(\w+) must be a number/g, (_, f) => {
        const field = fieldTranslations[f] || f;
        return `${field} phải là số hợp lệ`;
      });

      if (text === 'Unauthorized') return 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ';
      if (text === 'Forbidden resource') return 'Bạn không có quyền thực hiện thao tác này';
      if (text === 'Not Found') return 'Không tìm thấy dữ liệu yêu cầu';
      if (text === 'Bad Request') return 'Yêu cầu không hợp lệ';

      return text;
    };

    if (isHttpException) {
      const res = exception.getResponse();
      if (typeof res === 'string') {
        message = localize(res);
      } else if (typeof res === 'object' && res !== null) {
        const responseObj = res as Record<string, any>;
        const rawMsg = responseObj.message || exception.message;
        if (Array.isArray(rawMsg)) {
          message = rawMsg.map((m) => (typeof m === 'string' ? localize(m) : m));
        } else if (typeof rawMsg === 'string') {
          message = localize(rawMsg);
        } else {
          message = rawMsg;
        }
        error = responseObj.error || null;
      }
      if (message === 'Internal server error' || status >= 500) {
        message = 'Hệ thống đang bận, vui lòng thử lại sau ít phút!';
      }
    } else if (exception instanceof Error) {
      this.logger.error(
        `Unhandled Exception: ${exception.message}`,
        exception.stack,
      );
      message = 'Hệ thống đang bận, vui lòng thử lại sau ít phút!';
    }

    response.status(status).json({
      success: false,
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      message,
      ...(error && { error }),
    });
  }
}
