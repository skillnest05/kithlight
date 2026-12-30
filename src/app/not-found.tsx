import { Frame } from '../components/site/frame.tsx';

export const metadata = { title: 'Page not found' };
export default function NotFound() {
  return (
    <Frame>
      <div className="wide text">
        <h1>This page is not here</h1>
        <p>Perhaps the address has a typing mistake.</p>
        <p>
          <a className="button" href="/">
            Back to the first page
          </a>
        </p>
      </div>
    </Frame>
  );
}
