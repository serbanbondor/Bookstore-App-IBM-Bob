export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request(method, path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Cannot reach the server. Please check your connection and try again.');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = data?.error;
    throw new ApiError(res.status, err?.code ?? 'ERROR', err?.message ?? 'Something went wrong', err?.details);
  }
  return data;
}

const qs = (params = {}) => {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  const s = sp.toString();
  return s ? `?${s}` : '';
};

export const api = {
  register: (b) => request('POST', '/auth/register', b),
  login: (b) => request('POST', '/auth/login', b),
  logout: () => request('POST', '/auth/logout'),
  me: () => request('GET', '/auth/me'),
  categories: () => request('GET', '/categories'),
  brands: () => request('GET', '/brands'),
  writers: () => request('GET', '/writers'),
  books: (params) => request('GET', `/books${qs(params)}`),
  shelves: () => request('GET', '/shelves'),
  book: (id) => request('GET', `/books/${id}`),
  reviews: (id) => request('GET', `/books/${id}/reviews`),
  addReview: (id, b) => request('POST', `/books/${id}/reviews`, b),
  cart: (params) => request('GET', `/cart${qs(params)}`),
  addToCart: (bookId, quantity = 1) => request('POST', '/cart/items', { bookId, quantity }),
  setCartQty: (bookId, quantity) => request('PUT', `/cart/items/${bookId}`, { quantity }),
  removeFromCart: (bookId) => request('DELETE', `/cart/items/${bookId}`),
  wishlist: () => request('GET', '/wishlist'),
  addWish: (id) => request('PUT', `/wishlist/${id}`),
  removeWish: (id) => request('DELETE', `/wishlist/${id}`),
  addresses: () => request('GET', '/addresses'),
  orders: () => request('GET', '/orders'),
  order: (id) => request('GET', `/orders/${id}`),
  placeOrder: (b) => request('POST', '/orders', b),
  cancelOrder: (id) => request('POST', `/orders/${id}/cancel`),
  buyAgain: (id) => request('POST', `/orders/${id}/buy-again`),
};
