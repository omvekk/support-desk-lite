import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { demoTicketFixtureKeys, demoTicketId } from '../src/demo/demo-fixture-ids.js';
import {
  demoKnowledgeArticleFixtures,
  demoKnowledgeArticleId,
} from '../src/demo/demo-knowledge-fixtures.js';

const apiRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const outputDir = resolve(apiRoot, '../../apps/web/e2e/generated');
mkdirSync(outputDir, { recursive: true });

const payload = {
  tickets: demoTicketFixtureKeys.map((key) => ({
    key,
    id: demoTicketId(key),
  })),
  knowledgeArticles: demoKnowledgeArticleFixtures.map((article) => ({
    key: article.key,
    id: demoKnowledgeArticleId(article.key),
    publishedTitle: article.publishedTitle ?? article.draftTitle,
  })),
};

writeFileSync(resolve(outputDir, 'demo-fixtures.json'), `${JSON.stringify(payload, null, 2)}\n`);
