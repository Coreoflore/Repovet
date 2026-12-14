import { track } from '../utils/runtime.js';
export function asyncHandler(handler) {
  return (req, res, next) => track(Promise.resolve().then(() => handler(req, res))).catch(next);
}
