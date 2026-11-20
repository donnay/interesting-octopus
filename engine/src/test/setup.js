import '@testing-library/jest-dom';

// JSDOM / Node 22 localStorage mock
if (typeof window !== 'undefined') {
  let store = {};
  const localStorageMock = {
    getItem: (key) => store[key] || null,
    setItem: (key, value) => {
      store[key] = String(value);
    },
    removeItem: (key) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    }
  };
  Object.defineProperty(window, 'localStorage', {
    value: localStorageMock,
    writable: true
  });
  Object.defineProperty(global, 'localStorage', {
    value: localStorageMock,
    writable: true
  });
}
