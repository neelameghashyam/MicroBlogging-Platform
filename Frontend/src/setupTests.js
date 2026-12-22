import '@testing-library/jest-dom';
import { TextDecoder, TextEncoder } from 'util';

// React Router 7 needs these, and the jsdom used by react-scripts doesn't provide them
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;
