import { getErrorMessage, getFieldErrors, fileUrl } from './api';
import { parseKeywords, plural, timeAgo } from './format';
import { isStrongPassword } from './password';

vi.mock('../config/axios', () => ({ default: { defaults: { baseURL: 'http://api.test' } } }));

describe('getErrorMessage', () => {
    it('explains when the server could not be reached', () => {
        expect(getErrorMessage(new Error('Network Error'), 'x')).toMatch(/Could not reach the server/);
    });

    it('prefers the first validation message, then the error, then the fallback', () => {
        expect(getErrorMessage({ response: { data: { errors: [{ msg: 'Title is required' }] } } }, 'x')).toBe('Title is required');
        expect(getErrorMessage({ response: { data: { error: 'Not allowed' } } }, 'x')).toBe('Not allowed');
        expect(getErrorMessage({ response: { data: {} } }, 'Fallback')).toBe('Fallback');
    });

    it('does not show a single letter when errors is a string', () => {
        expect(getErrorMessage({ response: { data: { errors: 'you dont have access' } } }, 'Fallback')).toBe('Fallback');
    });
});

describe('getFieldErrors', () => {
    it('maps validation errors to fields, keeping the first message per field', () => {
        const err = { response: { data: { errors: [{ path: 'email', msg: 'first' }, { path: 'email', msg: 'second' }, { path: 'password', msg: 'weak' }] } } };
        expect(getFieldErrors(err)).toEqual({ email: 'first', password: 'weak' });
    });

    it('returns nothing for other errors', () => {
        expect(getFieldErrors({ response: { data: { error: 'x' } } })).toEqual({});
    });
});

describe('fileUrl', () => {
    it('builds a URL on the API and encodes spaces', () => {
        expect(fileUrl('/api/media/abc/my pic.png')).toBe('http://api.test/api/media/abc/my%20pic.png');
        expect(fileUrl(undefined)).toBeNull();
    });
});

describe('format helpers', () => {
    it('parses keywords without duplicates, #, case or blanks', () => {
        expect(parseKeywords(' Art, #art,  Sketching ,,')).toEqual(['art', 'sketching']);
        expect(parseKeywords(undefined)).toEqual([]);
    });

    it('pluralises', () => {
        expect(plural(1, 'post')).toBe('1 post');
        expect(plural(2, 'post')).toBe('2 posts');
    });

    it('describes recent times', () => {
        expect(timeAgo(Date.now())).toBe('Just now');
        expect(timeAgo(Date.now() - 5 * 60 * 1000)).toBe('5m ago');
    });
});

describe('password rules', () => {
    it('match the backend', () => {
        expect(isStrongPassword('Demo@1234')).toBe(true);
        expect(isStrongPassword('demo@1234')).toBe(false);
        expect(isStrongPassword('Demo12345')).toBe(false);
        expect(isStrongPassword('Aa1!' + 'x'.repeat(70))).toBe(false);
    });
});
