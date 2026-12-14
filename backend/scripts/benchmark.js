import '../config/load.js';
import { benchmark } from './compareModels.js';

const [target = 'offline', ...flags] = process.argv.slice(2);
try {
  if (flags.some((f) => f !== '--quick'))
    throw Error('Choose offline, nvidia, groq or compare, optionally followed by --quick.');
  if (!(await benchmark(target, { quick: flags.includes('--quick') }))) process.exitCode = 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
