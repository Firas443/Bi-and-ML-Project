import { useState } from 'react';

/** Site account sign-in, used with the secure embed link. */
export default function SignIn({ onDone }) {
  const [state, setState] = useState('');
  const submit = async (event) => {
    event.preventDefault();
    setState('busy');
    const body = JSON.stringify(Object.fromEntries(new FormData(event.currentTarget)));
    const res = await fetch('/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body }).catch(() => null);
    if (res?.ok) return onDone();
    setState(res?.status === 401 ? 'Identifiant ou mot de passe incorrect.' : 'Le serveur ne répond pas. Réessayez dans un instant.');
  };
  return (
    <form className="sign-in" onSubmit={submit}>
      <label>
        Identifiant
        <input name="name" autoComplete="username" autoCapitalize="none" required />
      </label>
      <label>
        Mot de passe
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      <p role="alert">{state === 'busy' ? '' : state}</p>
      <button type="submit" className="button" disabled={state === 'busy'}>
        Se connecter
      </button>
    </form>
  );
}
