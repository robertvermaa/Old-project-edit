export type ErrorType<ErrorData = unknown> = ErrorData;
export type BodyType<BodyData = unknown> = BodyData;
export type AuthTokenGetter = () => string | null | undefined;

let baseUrl = '';
let authTokenGetter: AuthTokenGetter = () => localStorage.getItem('token');

export const setBaseUrl = (url: string) => {
  baseUrl = url;
};

export const setAuthTokenGetter = (getter: AuthTokenGetter) => {
  authTokenGetter = getter;
};

export const customFetch = async <T>(
  url: string,
  options?: RequestInit
): Promise<T> => {
  const token = authTokenGetter();

  const headers: HeadersInit = {
    ...options?.headers,
  };

  if (token) {
    (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  }

  const fullUrl = baseUrl ? `${baseUrl}${url}` : url;

  const response = await fetch(fullUrl, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    localStorage.removeItem('token');
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
    throw new Error('Unauthorized');
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Request failed' }));
    throw new Error(error.message || 'Request failed');
  }

  return response.json();
};
