import { LocalizedMessage } from '../../presentation/LocalizedMessage';
import { PresentationSettings } from '../../widgets/presentation-settings';
import { App } from './App';

/** The game document's screen, imported once the presentation is ready (→startPresentation). */
export default function Game() {
  return /^\/design-system(?:\/|\.html)?$/.test(location.pathname) ? (
    <main style={{ padding: 24 }}>
      <h1>
        <LocalizedMessage id="copy.main.10ac389f48" />
      </h1>
      <a href="/">
        <LocalizedMessage id="copy.main.0bf2b10d97" />
      </a>
    </main>
  ) : (
    <>
      <App />
      <PresentationSettings />
    </>
  );
}
