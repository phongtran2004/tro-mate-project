import { createSign, generateKeyPairSync } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { FirebaseTokenVerifierService } from './firebase-token-verifier.service';

const PROJECT_ID = 'tro-mate-test';
const KID = 'key-1';

const googleKeys = generateKeyPairSync('rsa', { modulusLength: 2048 });
const attackerKeys = generateKeyPairSync('rsa', { modulusLength: 2048 });

const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

function signToken(
  payload: Record<string, unknown>,
  options: { privateKey?: typeof googleKeys.privateKey; header?: Record<string, unknown> } = {},
) {
  const header = options.header ?? { alg: 'RS256', kid: KID, typ: 'JWT' };
  const signingInput = `${b64(header)}.${b64(payload)}`;
  const signature = createSign('RSA-SHA256')
    .update(signingInput)
    .sign(options.privateKey ?? googleKeys.privateKey)
    .toString('base64url');
  return `${signingInput}.${signature}`;
}

function validPayload(overrides: Record<string, unknown> = {}) {
  const now = Math.floor(Date.now() / 1000);
  return {
    aud: PROJECT_ID,
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    sub: 'firebase-uid-1',
    iat: now - 10,
    exp: now + 3600,
    phone_number: '+84901234567',
    ...overrides,
  };
}

class TestVerifier extends FirebaseTokenVerifierService {
  protected async loadPublicKeys() {
    return {
      keys: {
        [KID]: googleKeys.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
      },
      ttlMs: 60_000,
    };
  }
}

describe('FirebaseTokenVerifierService', () => {
  let verifier: FirebaseTokenVerifierService;

  beforeEach(() => {
    verifier = new TestVerifier({
      get: (key: string) => (key === 'FIREBASE_PROJECT_ID' ? PROJECT_ID : undefined),
    } as any);
  });

  it('returns the verified phone number in local format for a genuine token', async () => {
    expect(await verifier.verifyPhoneNumber(signToken(validPayload()))).toBe('0901234567');
  });

  it('rejects an unsigned token that only carries a base64 payload', async () => {
    const forged = `x.${b64({ phone_number: '+84901234567' })}.x`;
    expect(await verifier.verifyPhoneNumber(forged)).toBeNull();
  });

  it('rejects a token signed with a key that is not a Google key', async () => {
    const forged = signToken(validPayload(), { privateKey: attackerKeys.privateKey });
    expect(await verifier.verifyPhoneNumber(forged)).toBeNull();
  });

  it('rejects a token whose payload was changed after signing', async () => {
    const [header, , signature] = signToken(validPayload()).split('.');
    const tampered = `${header}.${b64(validPayload({ phone_number: '+84999999999' }))}.${signature}`;
    expect(await verifier.verifyPhoneNumber(tampered)).toBeNull();
  });

  it('rejects the "none" algorithm', async () => {
    const token = signToken(validPayload(), { header: { alg: 'none', kid: KID } });
    expect(await verifier.verifyPhoneNumber(token)).toBeNull();
  });

  it('rejects a token issued for another Firebase project', async () => {
    const token = signToken(
      validPayload({ aud: 'other-app', iss: 'https://securetoken.google.com/other-app' }),
    );
    expect(await verifier.verifyPhoneNumber(token)).toBeNull();
  });

  it('rejects an expired token', async () => {
    const past = Math.floor(Date.now() / 1000) - 10;
    expect(await verifier.verifyPhoneNumber(signToken(validPayload({ exp: past })))).toBeNull();
  });

  it('rejects a token without a phone number', async () => {
    const token = signToken(validPayload({ phone_number: undefined }));
    expect(await verifier.verifyPhoneNumber(token)).toBeNull();
  });

  it('rejects every token when the Firebase project is not configured', async () => {
    const unconfigured = new TestVerifier({ get: () => undefined } as any);
    expect(await unconfigured.verifyPhoneNumber(signToken(validPayload()))).toBeNull();
  });
});
