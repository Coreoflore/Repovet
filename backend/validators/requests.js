import { z } from 'zod';
import { env } from '../config/env.js';
import { parseRepositoryUrl } from '../services/githubService.js';
import { validateResumeText } from '../services/uploadService.js';
export const id = z.strictObject({
  id: z
    .string()
    .regex(/^[a-f\d]{24}$/i, 'Invalid session ID.')
    .toLowerCase(),
});
export const empty = z.strictObject({});
const repository = z
  .string()
  .trim()
  .max(512)
  .transform(parseRepositoryUrl)
  .refine(Boolean, { message: 'Enter a valid public GitHub repository URL.' });
const clean = (limit) => z.string().trim().min(1).max(limit);
export const session = z
  .strictObject({
    resumeText: clean(env.MAX_RESUME_CHARACTERS).superRefine((text, ctx) => {
      if (text.length <= env.MAX_RESUME_CHARACTERS) {
        const result = validateResumeText(text);
        if (!result.valid) ctx.addIssue({ code: 'custom', message: result.reason });
      }
    }),
    targetRole: clean(100).regex(/^[^\r\n\x00-\x1f]+$/),
    questionCount: z.number().int().min(3).max(10).default(env.QUESTION_COUNT),
    repoUrl: z.union([repository, z.literal('')]).optional(),
    repoUrls: z.array(repository).max(env.MAX_REPOSITORIES).default([]),
    adaptive: z.boolean().default(false),
  })
  .transform(({ repoUrl, repoUrls, ...rest }) => {
    const urls = repoUrls.length ? repoUrls : repoUrl ? [repoUrl] : [];
    return { ...rest, repoUrls: [...new Map(urls.map((u) => [u.toLowerCase(), u])).values()] };
  });
export const answer = z.strictObject({
  questionId: z
    .union([z.string().regex(/^[0-9]$/), z.number().int().min(0).max(9)])
    .transform(String),
  answerText: clean(env.MAX_ANSWER_CHARACTERS),
});
export const contact = z.strictObject({
  name: clean(100).regex(/^[^\r\n]+$/),
  email: z.email().max(150),
  message: clean(5000),
});
export const jobKey = z.uuid();
