import { useState } from 'react';
import { getOwner } from '../services/api.js';
export default function Recovery() {
  const [code, setCode] = useState('');
  return (
    <details className="basis-full order-last max-w-xl hint mt-4">
      <summary className="cursor-pointer text-paper">Opening an older interview?</summary>
      <p className="my-3">
        New interviews are linked to the browser that started them. For sessions created before
        browser protection, contact the team to verify ownership. They may ask for your recovery ID.
      </p>
      {code ? (
        <code className="break-all select-all">{code}</code>
      ) : (
        <button
          className="quiet"
          type="button"
          onClick={async () => {
            try {
              setCode((await getOwner()).recoveryId);
            } catch {
              setCode('Could not load the ID. Try again later.');
            }
          }}
        >
          Show recovery ID
        </button>
      )}
    </details>
  );
}
