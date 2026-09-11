export interface IOtpService {
  /**
   * Generates and dispatches an OTP to the given phone number.
   * @param phoneNumber Destination phone number
   * @param purpose Purpose of the OTP (e.g., 'REGISTER', 'ADD_PHONE', 'CHANGE_PHONE')
   */
  sendOtp(
    phoneNumber: string,
    purpose: string,
  ): Promise<{ success: boolean; message: string; debugOtp?: string }>;

  /**
   * Verifies an OTP code provided by the user.
   * @param phoneNumber Destination phone number
   * @param code The 6-digit OTP code
   * @param purpose Purpose of the OTP
   */
  verifyOtp(
    phoneNumber: string,
    code: string,
    purpose: string,
  ): Promise<boolean>;
}

export const OTP_SERVICE = 'OTP_SERVICE';
