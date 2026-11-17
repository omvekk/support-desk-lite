export function excerptFromMarkdownBody(body: string): string {
  const plain = body
    .replace(/[#*`-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!plain) {
    return '';
  }
  if (plain.length <= 70) {
    return plain;
  }
  return `${plain.slice(0, 70)}…`;
}
