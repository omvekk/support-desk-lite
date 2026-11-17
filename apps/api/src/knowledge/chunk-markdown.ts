export const knowledgeChunkTargetTokens = 500;
export const knowledgeChunkMaximumTokens = 800;
export const knowledgeChunkOverlapTokens = 80;
export const knowledgeChunkMaximumContextTokens = 150;

export type KnowledgeMarkdownChunk = {
  ordinal: number;
  sectionContext: string;
  content: string;
};

type Section = {
  headingPath: string[];
  paragraphs: string[];
};

export function estimateTokenCount(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function splitByMaxTokens(text: string, maxTokens: number): string[] {
  if (estimateTokenCount(text) <= maxTokens) return [text];
  const parts: string[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(text.length, start + maxTokens * 4);
    while (end > start + 1 && estimateTokenCount(text.slice(start, end)) > maxTokens) {
      end -= 1;
    }
    if (end === start) {
      end = Math.min(text.length, start + 1);
    }
    parts.push(text.slice(start, end));
    start = end;
  }
  return parts;
}

function splitParagraph(text: string, maxTokens: number): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length <= 1) {
    return splitByMaxTokens(trimmed, maxTokens);
  }

  const parts: string[] = [];
  let current: string[] = [];

  for (const word of words) {
    const candidate = current.length > 0 ? `${current.join(' ')} ${word}` : word;
    if (estimateTokenCount(candidate) > maxTokens && current.length > 0) {
      parts.push(current.join(' '));
      if (estimateTokenCount(word) > maxTokens) {
        parts.push(...splitByMaxTokens(word, maxTokens));
        current = [];
      } else {
        current = [word];
      }
      continue;
    }
    if (estimateTokenCount(candidate) > maxTokens) {
      parts.push(...splitByMaxTokens(word, maxTokens));
      current = [];
      continue;
    }
    current.push(word);
  }

  if (current.length > 0) {
    const tail = current.join(' ');
    if (estimateTokenCount(tail) > maxTokens) {
      parts.push(...splitByMaxTokens(tail, maxTokens));
    } else {
      parts.push(tail);
    }
  }
  return parts;
}

function parseSections(body: string): Section[] {
  const sections: Section[] = [{ headingPath: [], paragraphs: [] }];
  const lines = body.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const headingMatch = /^(#{1,6})\s+(.+)$/.exec(line);
    if (headingMatch) {
      const level = headingMatch[1]?.length ?? 1;
      const title = headingMatch[2]?.trim() ?? '';
      const previous = sections.at(-1);
      if (previous && previous.paragraphs.length === 0 && previous.headingPath.length === 0) {
        sections.pop();
      }
      const parentPath = sections.at(-1)?.headingPath ?? [];
      const nextPath = [...parentPath.slice(0, Math.max(0, level - 1)), title];
      sections.push({ headingPath: nextPath, paragraphs: [] });
      continue;
    }

    const active = sections.at(-1);
    if (!active) continue;
    if (line.trim() === '') {
      active.paragraphs.push('');
      continue;
    }

    if (line.startsWith('- ') || line.startsWith('* ') || /^\d+\.\s/.test(line)) {
      active.paragraphs.push(line.trim());
      continue;
    }

    const lastIndex = active.paragraphs.length - 1;
    if (lastIndex >= 0 && active.paragraphs[lastIndex] !== '') {
      active.paragraphs[lastIndex] = `${active.paragraphs[lastIndex]} ${line.trim()}`;
    } else {
      active.paragraphs.push(line.trim());
    }
  }

  return sections.filter((section) =>
    section.paragraphs.some((paragraph) => paragraph.trim().length > 0),
  );
}

function fitTextToTokenBudget(text: string, maxTokens: number): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  if (estimateTokenCount(trimmed) <= maxTokens) return trimmed;
  return splitByMaxTokens(trimmed, maxTokens)[0] ?? trimmed.slice(0, maxTokens * 4);
}

function clampSectionContextForChunking(sectionContext: string): string {
  return fitTextToTokenBudget(sectionContext, knowledgeChunkMaximumContextTokens);
}

function buildSectionContext(title: string, headingPath: string[]): string {
  const safeTitle = fitTextToTokenBudget(title, knowledgeChunkMaximumContextTokens);
  if (headingPath.length === 0) return safeTitle;
  const pathBudget = Math.max(
    32,
    knowledgeChunkMaximumContextTokens - estimateTokenCount(`${safeTitle} > `),
  );
  const safePath = headingPath.map((segment) => fitTextToTokenBudget(segment, pathBudget));
  const joined = `${safeTitle} > ${safePath.join(' > ')}`;
  return clampSectionContextForChunking(joined);
}

function appendChunk(chunks: KnowledgeMarkdownChunk[], sectionContext: string, body: string): void {
  const trimmed = body.trim();
  if (!trimmed) return;

  const contextForChunk = clampSectionContextForChunking(sectionContext);
  const prefix = `${contextForChunk}\n\n`;
  const prefixTokens = estimateTokenCount(prefix);
  const bodyBudget = Math.max(64, knowledgeChunkMaximumTokens - prefixTokens);
  const bodyParts =
    estimateTokenCount(trimmed) > bodyBudget ? splitParagraph(trimmed, bodyBudget) : [trimmed];

  for (const part of bodyParts) {
    let content = `${prefix}${part}`;
    if (estimateTokenCount(content) > knowledgeChunkMaximumTokens) {
      const slices = splitByMaxTokens(part, bodyBudget);
      for (const slice of slices) {
        content = `${prefix}${slice}`;
        if (estimateTokenCount(content) <= knowledgeChunkMaximumTokens) {
          chunks.push({
            ordinal: chunks.length,
            sectionContext: contextForChunk,
            content,
          });
        }
      }
      continue;
    }
    chunks.push({
      ordinal: chunks.length,
      sectionContext: contextForChunk,
      content,
    });
  }
}

function packParagraphs(
  chunks: KnowledgeMarkdownChunk[],
  sectionContext: string,
  paragraphs: string[],
): void {
  const contextForChunking = clampSectionContextForChunking(sectionContext);
  let buffer: string[] = [];
  let bufferTokens = 0;

  const flush = () => {
    if (buffer.length === 0) return;
    appendChunk(chunks, contextForChunking, buffer.join('\n\n'));
    const overlapParagraphs: string[] = [];
    let overlapTokens = 0;
    for (let index = buffer.length - 1; index >= 0; index -= 1) {
      const paragraph = buffer[index];
      if (!paragraph) continue;
      const paragraphTokens = estimateTokenCount(paragraph);
      if (paragraphTokens > knowledgeChunkOverlapTokens) {
        const tailChars = knowledgeChunkOverlapTokens * 4;
        overlapParagraphs.unshift(paragraph.slice(Math.max(0, paragraph.length - tailChars)));
        overlapTokens += knowledgeChunkOverlapTokens;
        break;
      }
      if (
        overlapTokens + paragraphTokens > knowledgeChunkOverlapTokens &&
        overlapParagraphs.length > 0
      ) {
        break;
      }
      overlapParagraphs.unshift(paragraph);
      overlapTokens += paragraphTokens;
    }
    buffer = overlapParagraphs;
    bufferTokens = overlapTokens;
  };

  for (const paragraph of paragraphs) {
    const trimmed = paragraph.trim();
    if (!trimmed) continue;

    const contentBudget = Math.max(
      64,
      knowledgeChunkMaximumTokens - estimateTokenCount(`${contextForChunking}\n\n`),
    );
    const parts =
      estimateTokenCount(trimmed) > contentBudget
        ? splitParagraph(trimmed, contentBudget)
        : [trimmed];

    for (const part of parts) {
      const partTokens = estimateTokenCount(part);
      if (bufferTokens + partTokens > knowledgeChunkTargetTokens && buffer.length > 0) {
        flush();
      }
      buffer.push(part);
      bufferTokens += partTokens;
      if (bufferTokens >= knowledgeChunkTargetTokens) flush();
    }
  }

  flush();
}

export function chunkPublicKnowledgeMarkdown(input: {
  title: string;
  body: string;
}): KnowledgeMarkdownChunk[] {
  const sections = parseSections(input.body);
  const chunks: KnowledgeMarkdownChunk[] = [];

  if (sections.length === 0) {
    appendChunk(chunks, input.title, input.title);
    return chunks.map((chunk, index) => ({ ...chunk, ordinal: index }));
  }

  for (const section of sections) {
    const sectionContext = buildSectionContext(input.title, section.headingPath);
    packParagraphs(chunks, sectionContext, section.paragraphs);
  }

  if (chunks.length === 0) {
    appendChunk(chunks, input.title, input.body.trim() || input.title);
  }

  return chunks.map((chunk, index) => ({ ...chunk, ordinal: index }));
}
