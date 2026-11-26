import { stdin, stdout } from 'node:process';
import { emitKeypressEvents } from 'node:readline';
import { createInterface } from 'node:readline/promises';
import { createDbClient } from '@repo/db';
import { apiEnv } from '../env.js';
import { createAuth } from './index.js';
import { runFirstAdminInitializer } from './initialize-first-admin.js';

function readEmail(): Promise<string> {
  const prompt = createInterface({ input: stdin, output: stdout });
  return prompt.question('Login email: ').finally(() => prompt.close());
}

function readHiddenPassword(prompt: string): Promise<string> {
  emitKeypressEvents(stdin);
  const priorRawMode = stdin.isRaw ?? false;
  stdout.write(prompt);
  stdin.setRawMode(true);
  stdin.resume();

  return new Promise((resolve, reject) => {
    let value = '';
    const finish = (error?: Error) => {
      stdin.off('keypress', onKeypress);
      stdin.setRawMode(priorRawMode);
      stdin.pause();
      stdout.write('\n');
      if (error) reject(error);
      else resolve(value);
    };
    const onKeypress = (input: string, key: { name?: string; ctrl?: boolean; meta?: boolean }) => {
      if (key.ctrl && key.name === 'c') {
        finish(new Error('Initialization cancelled'));
        return;
      }
      if (key.name === 'return' || key.name === 'enter') {
        finish();
        return;
      }
      if (key.name === 'backspace') {
        value = Array.from(value).slice(0, -1).join('');
        return;
      }
      if (key.ctrl || key.meta || !input || /[\r\n]/.test(input)) return;
      value += input;
    };

    stdin.on('keypress', onKeypress);
  });
}

async function main() {
  const database = createDbClient(apiEnv.DATABASE_URL);
  try {
    const auth = createAuth(database.db, apiEnv);
    const result = await runFirstAdminInitializer({
      database: database.db,
      auth,
      businessWritesAllowed: process.env.BUSINESS_READ_ONLY === 'false',
      terminal: {
        isInteractive: Boolean(stdin.isTTY && stdout.isTTY && stdin.setRawMode),
        readEmail,
        readPassword: readHiddenPassword,
      },
      write: (message) => stdout.write(`${message}\n`),
    });
    if (result.status !== 'initialized') process.exitCode = 1;
  } finally {
    await database.pool.end();
  }
}

await main();
