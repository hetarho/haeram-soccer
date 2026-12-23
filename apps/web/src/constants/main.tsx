import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { richMessage } from '../presentation/LocalizedMessage';
import { resolvePackEntry } from '../presentation/registry';
import { installSourceMessages } from '../presentation/text';

const root = createRoot(document.getElementById('root')!);
/** The page reads source text only: it arrives with the default locale pack (→installSourceMessages). */
async function start() {
  const { createPresentationResources } = await import('../adapters/presentationResources');
  const resources = createPresentationResources({ fetch });
  const registry = await resources.loadRegistry('locale');
  const { pack } = await resources.loadPack('locale', resolvePackEntry(registry));
  installSourceMessages(pack.messages);
  const { ConstantsPage } = await import('./ConstantsPage');
  root.render(
    <StrictMode>
      <ConstantsPage />
    </StrictMode>,
  );
}
void start().catch(() =>
  root.render(
    <main style={{ padding: 24 }}>
      <p role="alert">{richMessage('copy.react.16f89a11ed')}</p>
      <button onClick={() => location.reload()}>{richMessage('presentation.retry')}</button>
    </main>,
  ),
);
