import './config/load-env.js';
import { parseApiEnv } from './config/env.js';

export const apiEnv = parseApiEnv(process.env);
