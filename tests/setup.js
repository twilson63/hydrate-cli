// Jest setup file

// Mock fetch for testing
const mockFetch = jest.fn();
global.fetch = mockFetch;

// Mock console methods to reduce noise in tests
global.console = {
  ...console,
  log: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  info: jest.fn(),
  debug: jest.fn()
};

// Reset mocks before each test
beforeEach(() => {
  jest.clearAllMocks();
  mockFetch.mockReset();
});

// Global test utilities
global.testUtils = {
  // Create a mock response
  createMockResponse: (data, status = 200) => ({
    ok: status >= 200 && status < 300,
    status,
    json: jest.fn().mockResolvedValue(data),
    text: jest.fn().mockResolvedValue(typeof data === 'string' ? data : JSON.stringify(data))
  }),

  // Create a mock fetch implementation
  mockFetchImplementation: (responses) => {
    let callIndex = 0;
    mockFetch.mockImplementation(() => {
      const response = responses[callIndex % responses.length];
      callIndex++;
      return Promise.resolve(response);
    });
  },

  // Wait for promises to resolve
  flushPromises: () => new Promise(resolve => setImmediate(resolve)),

  // Create a delay
  delay: (ms) => new Promise(resolve => setTimeout(resolve, ms))
};