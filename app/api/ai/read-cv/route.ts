// Reads a CV (file, photos or pasted text) into a profile. The file is not stored.
import { CvFileError, readCvFiles, type CvSource } from '@/lib/rive/read-file';
import { jsonBody, RiveError, riveRoute } from '@/lib/rive/request';
import { sharedRateLimit } from '@/lib/rate-limit-shared';
import { MAX_CV_TEXT, MIN_CV_TEXT } from '@/lib/rive/types';
import { readProfile } from '@/lib/rive/write';

export const maxDuration = 180;
/** Files one member may send a day, the ones we can't read included. */
const MAX_FILES = 40;

export const POST = riveRoute<CvSource>('read', {
  async read(req, { config, userId }) {
    if (req.headers.get('content-type')?.startsWith('multipart/form-data')) {
      // Opening a file is work too, so it is counted before it is opened.
      const tries = await sharedRateLimit(`ai:read-try:${userId}`, MAX_FILES, 24 * 60 * 60 * 1000);
      if (!tries.success) throw new RiveError('That was a lot of files for one day. Try again tomorrow, or paste the text of your CV.', 429);
      const form = await req.formData().catch(() => { throw new RiveError('The upload stopped halfway. Please try again.'); });
      const files = form.getAll('file').filter((f): f is File => typeof f !== 'string');
      try {
        return await readCvFiles(files, config.providerId === 'claude' || config.providerId === 'gemini');
      } catch (err) {
        if (err instanceof CvFileError) throw new RiveError(err.message);
        throw err;
      }
    }
    const { text } = await jsonBody(req);
    const cv = typeof text === 'string' ? text.trim() : '';
    if (cv.length < MIN_CV_TEXT) throw new RiveError('That is too short for a CV. Paste all of its text.');
    if (cv.length > MAX_CV_TEXT) throw new RiveError('That is too long for a CV. Paste only the CV itself.');
    return { text: cv, files: [] };
  },
  async run(source, { config }) {
    const profile = await readProfile(source, config);
    if (!profile) throw new RiveError('This does not look like a CV. Choose your CV and try again.', 422);
    return { profile };
  },
});
