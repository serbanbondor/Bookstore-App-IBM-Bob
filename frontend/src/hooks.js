import { useEffect, useState } from 'react';

/** Loads data with loading/error state. `fn` must be stable per `deps`. */
export function useAsync(fn, deps) {
  const [state, setState] = useState({ data: null, loading: true, error: '' });
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => active && setState((s) => ({ ...s, loading: true, error: '' })));
    fn()
      .then((data) => active && setState({ data, loading: false, error: '' }))
      .catch((e) => active && setState({ data: null, loading: false, error: e.message }));
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}
