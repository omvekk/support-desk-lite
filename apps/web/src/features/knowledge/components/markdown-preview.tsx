"use client";

import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";

export function MarkdownPreview({
  body,
  emptyLabel,
}: {
  body: string;
  emptyLabel: string;
}) {
  if (!body.trim()) {
    return (
      <p
        className="knowledge-md-preview knowledge-md-preview--empty"
        role="status"
      >
        {emptyLabel}
      </p>
    );
  }

  return (
    <div className="knowledge-md-preview">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSanitize]}
      >
        {body}
      </ReactMarkdown>
    </div>
  );
}
