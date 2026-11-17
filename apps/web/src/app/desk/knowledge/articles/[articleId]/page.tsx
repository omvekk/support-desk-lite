import { Suspense } from "react";
import { AuthenticatedWorkspace } from "@/components/authenticated-workspace";
import { KnowledgeArticleReadWorkspace } from "@/features/knowledge/components/knowledge-article-read-workspace";
import { KnowledgeArticleRouteLoading } from "@/features/knowledge/components/knowledge-article-route-loading";

export default function KnowledgeArticleReadPage({
  params,
}: {
  params: Promise<{ articleId: string }>;
}) {
  return (
    <AuthenticatedWorkspace kind="support">
      <Suspense fallback={<KnowledgeArticleRouteLoading />}>
        <ResolvedKnowledgeArticleRead params={params} />
      </Suspense>
    </AuthenticatedWorkspace>
  );
}

async function ResolvedKnowledgeArticleRead({
  params,
}: {
  params: Promise<{ articleId: string }>;
}) {
  const { articleId } = await params;
  return <KnowledgeArticleReadWorkspace articleId={articleId} />;
}
