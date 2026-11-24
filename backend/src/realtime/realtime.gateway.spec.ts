import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RealtimeGateway } from './realtime.gateway';

function createSocket(handshake: Record<string, any> = {}) {
  return {
    id: 'socket-1',
    data: {} as Record<string, any>,
    handshake: { auth: {}, headers: {}, query: {}, ...handshake },
    join: vi.fn(),
  } as any;
}

describe('RealtimeGateway room authorisation', () => {
  let gateway: RealtimeGateway;
  let jwtService: { verify: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    jwtService = { verify: vi.fn() };
    gateway = new RealtimeGateway(
      jwtService as any,
      { get: (key: string) => (key === 'app.jwt.accessSecret' ? 'secret' : undefined) } as any,
    );
  });

  it('puts an authenticated user only in their own room', async () => {
    jwtService.verify.mockReturnValue({ sub: 'user-1', role: 'USER' });
    const socket = createSocket({ auth: { token: 'valid' } });

    await gateway.handleConnection(socket);

    expect(socket.join).toHaveBeenCalledTimes(1);
    expect(socket.join).toHaveBeenCalledWith('user_user-1');
  });

  it('puts an administrator in the admin room based on the verified token', async () => {
    jwtService.verify.mockReturnValue({ sub: 'admin-1', role: 'ADMIN' });
    const socket = createSocket({ auth: { token: 'valid' } });

    await gateway.handleConnection(socket);

    expect(socket.join).toHaveBeenCalledWith('admin_room');
  });

  it('joins no room when the token is invalid', async () => {
    jwtService.verify.mockImplementation(() => {
      throw new Error('invalid signature');
    });
    const socket = createSocket({ auth: { token: 'forged' } });

    await gateway.handleConnection(socket);

    expect(socket.join).not.toHaveBeenCalled();
  });

  it('does not read the token from the query string', async () => {
    const socket = createSocket({ query: { token: 'valid' } });

    await gateway.handleConnection(socket);

    expect(jwtService.verify).not.toHaveBeenCalled();
    expect(socket.join).not.toHaveBeenCalled();
  });

  it('refuses an anonymous socket asking for the admin room', async () => {
    const socket = createSocket();

    const result = await gateway.handleJoinAdmin(socket);

    expect(result).toEqual({ joined: false });
    expect(socket.join).not.toHaveBeenCalled();
  });

  it('refuses a normal user asking for the admin room', async () => {
    const socket = createSocket();
    socket.data = { userId: 'user-1', role: 'USER' };

    await gateway.handleJoinAdmin(socket);

    expect(socket.join).not.toHaveBeenCalled();
  });

  it("refuses joining another user's room", async () => {
    const socket = createSocket();
    socket.data = { userId: 'user-1', role: 'USER' };

    const result = await gateway.handleJoinUser(socket, 'victim-2');

    expect(result).toEqual({ joined: false });
    expect(socket.join).not.toHaveBeenCalled();
  });

  it('allows rejoining your own room', async () => {
    const socket = createSocket();
    socket.data = { userId: 'user-1', role: 'USER' };

    await gateway.handleJoinUser(socket, 'user-1');

    expect(socket.join).toHaveBeenCalledWith('user_user-1');
  });
});
