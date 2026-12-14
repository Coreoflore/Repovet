import { busy, timeout } from '../../utils/runtime.js';
// Requests waiting for admission never hold a provider socket or parser worker.
export function gate(limit, capacity, waitMs) {
  let active = 0;
  const queue = [];
  return async function run(task, signal) {
    if (signal?.aborted) throw timeout();
    if (active >= limit) {
      if (queue.length >= capacity) throw busy();
      await new Promise((resolve, reject) => {
        const leave = () => {
          clearTimeout(timer);
          signal?.removeEventListener('abort', cancel);
        };
        const start = () => {
          leave();
          resolve();
        };
        const cancel = () => {
          queue.splice(queue.indexOf(start), 1);
          leave();
          reject(signal?.aborted ? timeout() : busy());
        };
        const timer = setTimeout(cancel, waitMs);
        signal?.addEventListener('abort', cancel, { once: true });
        queue.push(start);
      });
    } else active++;
    try {
      if (signal?.aborted) throw timeout();
      return await task();
    } finally {
      if (queue.length) queue.shift()();
      else active--;
    }
  };
}
