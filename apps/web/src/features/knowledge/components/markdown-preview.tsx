"use client";

import { cn } from "cn";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";

const markdownComponents: Components = {
  h1: ({ children }) => (
    <h1 className="mt-[22px] mb-2 text-[18px] font-[650] leading-[1.35] text-foreground">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mt-[22px] mb-2 text-[18px] font-[650] leading-[1.35] text-foreground">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-[22px] mb-2 text-[15.5px] font-[650] leading-[1.35] text-foreground">
      {children}
    </h3>
  ),
  p: ({ children }) => <p className="mb-3">{children}</p>,
  ul: ({ children }) => (
    <ul className="mb-3 list-disc pl-[22px]">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-3 list-decimal pl-[22px]">{children}</ol>
  ),
  li: ({ children }) => <li className="mb-1">{children}</li>,
  code: ({ children }) => (
    <code className="rounded-[5px] bg-[var(--surface-3)] px-1 py-px font-mono text-[13px]">
      {children}
    </code>
  ),
  pre: ({ children }) => (
    <pre className="mb-3.5 overflow-x-auto rounded-[7px] bg-foreground px-3.5 py-3 font-mono text-[13px] leading-[1.6] text-background [&>code]:bg-transparent [&>code]:p-0 [&>code]:text-inherit">
      {children}
    </pre>
  ),
  a: ({ children, href }) => (
    <a
      className="text-accent-foreground underline underline-offset-2"
      href={href}
      rel="noreferrer"
    >
      {children}
    </a>
  ),
  strong: ({ children }) => (
    <strong className="font-semibold text-foreground">{children}</strong>
  ),
  blockquote: ({ children }) => (
    <blockquote className="mb-3 border-l-2 border-border pl-3 text-muted-foreground">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-4 border-border" />,
  table: ({ children }) => (
    <table className="mb-3 w-full border-collapse text-[13.5px]">
      {children}
    </table>
  ),
  th: ({ children }) => (
    <th className="border border-border px-2 py-1 text-left font-semibold">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border border-border px-2 py-1">{children}</td>
  ),
};

export function MarkdownPreview({
  body,
  emptyLabel,
  variant = "editor",
}: {
  body: string;
  emptyLabel: string;
  variant?: "editor" | "article";
}) {
  const isArticle = variant === "article";

  if (!body.trim()) {
    if (isArticle) {
      return (
        <p className="m-0 text-[var(--muted-2)]" role="status">
          {emptyLabel}
        </p>
      );
    }

    return (
      <div
        className="min-h-[280px] rounded-[7px] border border-input bg-card px-4 py-3.5 text-[var(--muted-2)]"
        role="status"
      >
        {emptyLabel}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "break-words text-[var(--ink-2)] [&>:first-child]:mt-0",
        isArticle
          ? "text-[15px] leading-[1.75]"
          : "min-h-[280px] rounded-[7px] border border-input bg-card px-4 py-3.5 text-[15px] leading-[1.65]",
      )}
    >
      <ReactMarkdown
        components={markdownComponents}
        rehypePlugins={[rehypeSanitize]}
        remarkPlugins={[remarkGfm]}
      >
        {body}
      </ReactMarkdown>
    </div>
  );
}
