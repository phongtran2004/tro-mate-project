import { SetMetadata } from '@nestjs/common';

export const REQUIRE_PHONE_VERIFICATION_KEY = 'requirePhoneVerification';
export const RequirePhoneVerification = () =>
  SetMetadata(REQUIRE_PHONE_VERIFICATION_KEY, true);
