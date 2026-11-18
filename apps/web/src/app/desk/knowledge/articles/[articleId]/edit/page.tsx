import { Suspense } from "react";
import { AuthenticatedWorkspace } from "@/components/authenticated-workspace";
import { KnowledgeArticleEditorWorkspace } from "@/features/knowledge/components/knowledge-article-editor-workspace";
import { KnowledgeArticleRouteLoading } from "@/features/knowledge/components/knowledge-article-route-loading";
import { KnowledgeBreadcrumb } from "@/features/knowledge/components/knowledge-breadcrumb";

export default function EditKnowledgeArticlePage({
  params,
}: {
  params: Promise<{ articleId: string }>;
}) {
  return (
    <AuthenticatedWorkspace breadcrumb={<KnowledgeBreadcrumb />} kind="support">
      <Suspense fallback={<KnowledgeArticleRouteLoading />}>
        <ResolvedEditKnowledgeArticle params={params} />
      </Suspense>
    </AuthenticatedWorkspace>
  );
}

async function ResolvedEditKnowledgeArticle({
  params,
}: {
  params: Promise<{ articleId: string }>;
}) {
  const { articleId } = await params;
  return <KnowledgeArticleEditorWorkspace articleId={articleId} />;
}
