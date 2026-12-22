import { urlSeenFrom } from './use-app-url.ts';

describe('urlSeenFrom', () => {
  it.each([
    ['http://localhost:4203', 'localhost', 'http://localhost:4203'],
    ['http://localhost:4203', '192.168.1.20', 'http://192.168.1.20:4203'],
    ['https://tidy.example.com', 'example.com', 'https://tidy.example.com'],
  ])('gives %s from %s as %s', (url, hostname, expected) => {
    expect(urlSeenFrom(url, hostname)).toBe(expected);
  });
});
