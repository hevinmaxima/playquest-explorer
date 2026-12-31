import { subscribe } from 'node:diagnostics_channel';
import type { Socket } from 'node:net';

/**
 * Counts everything this process downloads, as it comes over the line: compressed, with all headers.
 * Returns a function that gives the total so far.
 */
export function trafficMeter(): () => number {
  const open = new Set<Socket>();
  let closed = 0;
  subscribe('net.client.socket', (message) => {
    const { socket } = message as { socket: Socket };
    open.add(socket);
    socket.once('close', () => {
      open.delete(socket);
      closed += socket.bytesRead;
    });
  });
  return () => {
    let total = closed;
    for (const socket of open) total += socket.bytesRead;
    return total;
  };
}
