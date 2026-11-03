import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { ticketCategorySchema, ticketPrioritySchema } from '@repo/contracts';
import { generateText, NoObjectGeneratedError, NoOutputGeneratedError, Output } from 'ai';
import { z } from 'zod';

export const ticketAnalysisOutputSchema = z
  .object({
    category: ticketCategorySchema,
    priority: ticketPrioritySchema,
    summary: z.string().trim().min(1).max(2000),
    suggestedReply: z.string().trim().min(1).max(4000),
  })
  .strict();

export type TicketAnalysisOutput = z.infer<typeof ticketAnalysisOutputSchema>;
export type TicketAnalysisInput = { subject: string; description: string };
export type AnalysisFailureReason = 'provider_unavailable' | 'invalid_response' | 'timed_out';
export const ticketAnalysisTimeoutMs = 30_000;
export const ticketAnalysisSdkMaxRetries = 0;

export class TicketAnalysisError extends Error {
  constructor(readonly failureReason: AnalysisFailureReason) {
    super(failureReason);
    this.name = 'TicketAnalysisError';
  }
}

const systemPrompt = `You analyze one new customer support ticket. Return only valid JSON with exactly these four keys: category, priority, summary, suggestedReply.
category must be one of account, usage, technical, billing, feature, other. priority must be one of low, medium, high. summary and suggestedReply must be nonempty strings.
Example: {"category":"technical","priority":"medium","summary":"The export fails for large date ranges.","suggestedReply":"Thanks for reporting this. We are investigating the export failure."}
Use the subject and original initial description only. Do not infer from later messages or other tickets.
For suggestedReply, follow an explicit reply-language request in the original subject or description first. Otherwise use the primary natural language of the description, with the subject as support; technical terms, code, and product names do not determine the language. Write the summary in the original primary language. An explicit reply-language request changes the reply language only, not the summary language. Do not translate the ticket.
Return fixed enum values for category and priority. Do not include explanations or additional keys.`;

export function createTicketAnalyzer(options: {
  apiKey: string;
  baseURL: string;
  model: string;
  fetch?: typeof fetch;
}) {
  const opendesign = createOpenAICompatible({
    name: 'opendesign',
    apiKey: options.apiKey,
    baseURL: options.baseURL,
    ...(options.fetch ? { fetch: options.fetch } : {}),
  });

  return async (input: TicketAnalysisInput): Promise<TicketAnalysisOutput> => {
    try {
      const result = await generateText({
        model: opendesign.chatModel(options.model),
        system: systemPrompt,
        prompt: `Original subject:\n${input.subject}\n\nOriginal initial description:\n${input.description}`,
        output: Output.object({ schema: ticketAnalysisOutputSchema }),
        timeout: ticketAnalysisTimeoutMs,
        maxRetries: ticketAnalysisSdkMaxRetries,
      });
      if (result.finishReason === 'length') throw new TicketAnalysisError('invalid_response');
      return ticketAnalysisOutputSchema.parse(result.output);
    } catch (error) {
      if (error instanceof TicketAnalysisError) throw error;
      if (NoObjectGeneratedError.isInstance(error) || NoOutputGeneratedError.isInstance(error)) {
        throw new TicketAnalysisError('invalid_response');
      }
      if (
        error instanceof Error &&
        /timeout|timed out|abort/i.test(`${error.name} ${error.message}`)
      ) {
        throw new TicketAnalysisError('timed_out');
      }
      throw new TicketAnalysisError('provider_unavailable');
    }
  };
}
