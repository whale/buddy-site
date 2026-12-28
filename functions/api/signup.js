import handler from '../../api/signup.js';
import { run } from '../../cloudflare/run.js';

export const onRequest = run(handler);
