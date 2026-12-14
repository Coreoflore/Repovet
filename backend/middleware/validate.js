import { AppError } from '../utils/runtime.js';
export function parse(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new AppError(
      400,
      'INVALID_INPUT',
      issue.code === 'custom'
        ? issue.message
        : 'Check ' + (issue.path[0] || 'the request fields') + ' and try again.'
    );
  }
  return result.data;
}
export const validate = (schema) => (req, _res, next) => {
  req.input = parse(schema, req.body ?? {});
  next();
};
