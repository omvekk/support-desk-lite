import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { opendesignEndpointEnvSchema, opendesignProviderEnvSchema } from '../config/worker-env.js';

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
    'Usage: corepack pnpm --filter @repo/api verify:opendesign --preflight\n' +
      '       corepack pnpm --filter @repo/api verify:opendesign --live\n' +
      '--preflight validates server configuration without a provider request. --live sends three sequential fictional examples and may use account quota.',
  );
}

function printPreflight(
  dependencies: Record<string, string>,
  liveCallsPlanned: number,
  apiKeyConfigured: boolean,
  timeoutMs: number,
  sdkMaxRetries: number,
): void {
  console.log(
    JSON.stringify(
      {
        event: 'preflight',
        provider: 'OpenDesign Cloud Chat Completions API',
        modelFamily: 'DeepSeek V4.1 Flash',
        configuredValues: ['OPENDESIGN_API_KEY', 'OPENDESIGN_API_BASE_URL', 'OPENDESIGN_MODEL'],
        liveCallsPlanned,
        apiKeyConfigured,
        timeoutMs,
        sdkMaxRetries,
        dependencies,
        outputContract: ['category', 'priority', 'summary', 'suggestedReply'],
        schemaValidation: 'production createTicketAnalyzer Zod schema',
        languageAdherence: 'manual review required; expected languages are printed per sample',
      },
      null,
      2,
    ),
  );
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--help') {
    printUsage();
    return;
  }
  const mode = args[0];
  if (args.length !== 1 || (mode !== '--preflight' && mode !== '--live')) {
    console.error(
      'Choose exactly one explicit mode. No credentials were loaded and no provider request was sent.',
    );
    printUsage();
    process.exitCode = 2;
    return;
  }
  if (process.env.NODE_ENV !== 'production') await import('../config/load-env.js');

  if (process.env.BUSINESS_READ_ONLY !== 'false') {
    console.error(
      'OpenDesign validation requires BUSINESS_READ_ONLY=false in a local or controlled writable environment. No provider request was sent.',
    );
    process.exitCode = 1;
    return;
  }

  const endpointConfig = opendesignEndpointEnvSchema.safeParse(process.env);
  if (!endpointConfig.success) {
    const names = [...new Set(endpointConfig.error.issues.map((issue) => String(issue.path[0])))];
    console.error(
      `Set or correct ${names.join(', ')} in apps/api/.env.local or the server process environment. No provider request was sent.`,
    );
    process.exitCode = 1;
    return;
  }

  const apiKey = process.env.OPENDESIGN_API_KEY?.trim();
  if (mode === '--live' && !apiKey) {
    console.error(
      'OPENDESIGN_API_KEY is missing from apps/api/.env.local or the server process environment. No provider request was sent.',
    );
    process.exitCode = 1;
    return;
  }

  globalThis.AI_SDK_LOG_WARNINGS = false;
  const [aiSdkVersion, compatibleVersion, zodVersion, analyzer] = await Promise.all([
    installedPackageVersion('ai'),
    installedPackageVersion('@ai-sdk/openai-compatible'),
    installedPackageVersion('zod'),
    import('./analyzer.js'),
  ]);
  const dependencies = {
    ai: aiSdkVersion,
    '@ai-sdk/openai-compatible': compatibleVersion,
    zod: zodVersion,
  };

  if (mode === '--preflight') {
    printPreflight(
      dependencies,
      0,
      Boolean(apiKey),
      analyzer.ticketAnalysisTimeoutMs,
      analyzer.ticketAnalysisSdkMaxRetries,
    );
    if (!apiKey) {
      console.log(
        'OPENDESIGN_API_KEY is not configured. Set it in apps/api/.env.local before --live.',
      );
    }
    console.log('No provider request was sent.');
    return;
  }

  const providerConfig = opendesignProviderEnvSchema.parse({
    ...endpointConfig.data,
    OPENDESIGN_API_KEY: apiKey ?? '',
  });

  printPreflight(
    dependencies,
    samples.length,
    true,
    analyzer.ticketAnalysisTimeoutMs,
    analyzer.ticketAnalysisSdkMaxRetries,
  );

  const analyze = analyzer.createTicketAnalyzer({
    apiKey: providerConfig.OPENDESIGN_API_KEY,
    baseURL: providerConfig.OPENDESIGN_API_BASE_URL,
    model: providerConfig.OPENDESIGN_MODEL,
  });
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
    'OpenDesign compatibility check could not start. Raw configuration and provider diagnostics were omitted.',
  );
  process.exitCode = 1;
});
