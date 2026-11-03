import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

type PackageManifest = { name: string; version: string };

function isPackageManifest(value: unknown): value is PackageManifest {
  return (
    typeof value === 'object' &&
    value !== null &&
    'name' in value &&
    typeof value.name === 'string' &&
    'version' in value &&
    typeof value.version === 'string'
  );
}

async function installedPackageVersion(name: string): Promise<string> {
  let directory = dirname(fileURLToPath(import.meta.resolve(name)));

  for (let depth = 0; depth < 8; depth += 1) {
    try {
      const manifest: unknown = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'));
      if (isPackageManifest(manifest) && manifest.name === name) return manifest.version;
    } catch {
      // Keep walking toward the package root; raw filesystem details are not useful here.
    }
    directory = dirname(directory);
  }

  throw new Error('Installed dependency version could not be determined.');
}

const samples = [
  {
    name: 'Chinese original language',
    expectedSummaryLanguage: 'Chinese',
    expectedReplyLanguage: 'Chinese',
    subject: '大文件导出接口返回 504',
    description:
      '您好，导出超过 20 MB 的 CSV 时接口会返回 HTTP 504。使用日期筛选后更容易复现，页面没有显示 trace id。请告知我们如何继续排查。',
  },
  {
    name: 'English original language',
    expectedSummaryLanguage: 'English',
    expectedReplyLanguage: 'English',
    subject: 'Cannot reset my password',
    description:
      'The reset link expires immediately after I request it. I tried twice from a private browser window, but I still cannot sign in. Please help me restore access.',
  },
  {
    name: 'Mixed technical terms with an explicit reply-language request',
    expectedSummaryLanguage: 'English (the primary language of the description)',
    expectedReplyLanguage: 'Chinese (explicitly requested)',
    subject: 'CSV export fails after 日期筛选',
    description:
      'The export request returns HTTP 504 when I apply 日期筛选 to a report larger than 20 MB. Please summarize the issue in the original language and reply to me in Chinese.',
  },
] as const;

function printUsage(): void {
  console.log(
    'Usage: corepack pnpm --filter @repo/api verify:deepseek --live\n' +
      'This sends three sequential requests to the official DeepSeek API and may incur charges. ' +
      'Use fictional sample content only.',
  );
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--help') {
    printUsage();
    return;
  }
  if (args.length !== 1 || args[0] !== '--live') {
    console.error(
      'Live validation requires an explicit --live argument. No credentials were loaded and no requests were sent.',
    );
    printUsage();
    process.exitCode = 2;
    return;
  }

  if (process.env.NODE_ENV !== 'production') await import('../config/load-env.js');

  if (process.env.BUSINESS_READ_ONLY !== 'false') {
    console.error(
      'Live validation requires BUSINESS_READ_ONLY=false. No provider request was sent.',
    );
    process.exitCode = 1;
    return;
  }

  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (!apiKey) {
    console.error(
      'DEEPSEEK_API_KEY is required in the server process environment or apps/api/.env.local. No provider request was sent.',
    );
    process.exitCode = 1;
    return;
  }

  const model = process.env.DEEPSEEK_MODEL?.trim() || 'deepseek-flash';
  if (model !== 'deepseek-flash') {
    console.error(
      'This compatibility check is scoped to the initial model deepseek-flash. No provider request was sent.',
    );
    process.exitCode = 1;
    return;
  }

  const [aiSdkVersion, deepseekVersion, zodVersion, analyzer] = await Promise.all([
    installedPackageVersion('ai'),
    installedPackageVersion('@ai-sdk/deepseek'),
    installedPackageVersion('zod'),
    import('./analyzer.js'),
  ]);

  console.log(
    JSON.stringify(
      {
        event: 'preflight',
        provider: 'official DeepSeek API',
        model,
        sequentialCalls: samples.length,
        thinking: 'disabled',
        timeoutMs: analyzer.ticketAnalysisTimeoutMs,
        sdkMaxRetries: 0,
        dependencies: {
          ai: aiSdkVersion,
          '@ai-sdk/deepseek': deepseekVersion,
          zod: zodVersion,
        },
        outputContract: ['category', 'priority', 'summary', 'suggestedReply'],
        schemaValidation: 'production createTicketAnalyzer Zod schema',
        languageAdherence: 'manual review required; expected languages are printed per sample',
      },
      null,
      2,
    ),
  );

  const analyze = analyzer.createTicketAnalyzer({ apiKey, model });
  for (const sample of samples) {
    try {
      const output = await analyze({ subject: sample.subject, description: sample.description });
      console.log(
        JSON.stringify(
          {
            event: 'sample-result',
            sample: sample.name,
            expectedSummaryLanguage: sample.expectedSummaryLanguage,
            expectedReplyLanguage: sample.expectedReplyLanguage,
            schemaValidated: true,
            output,
          },
          null,
          2,
        ),
      );
    } catch (error) {
      const failureReason =
        error instanceof analyzer.TicketAnalysisError ? error.failureReason : 'unexpected_error';
      console.error(
        JSON.stringify({
          event: 'sample-failed',
          sample: sample.name,
          failureReason,
          detail: 'Raw provider diagnostics and response bodies were omitted.',
        }),
      );
      process.exitCode = 1;
      return;
    }
  }

  console.log(
    'Review each observed summary and suggestedReply against its expected language above. ' +
      'The CLI validates the production four-field schema; it does not automatically judge natural-language adherence.',
  );
}

main().catch(() => {
  console.error(
    'DeepSeek compatibility check could not start. Raw configuration and provider diagnostics were omitted.',
  );
  process.exitCode = 1;
});
