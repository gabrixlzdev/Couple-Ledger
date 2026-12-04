import {describe,it,expect} from 'vitest';

describe('Monetary math sanity check', () => {
    it('prove that floating point 0.1+0.2 is not equal to 0.3', () => {
        expect(0.1 + 0.2).not.toBe(0.3);
    });
    it('prove that integer cents 10 + 20 is strictly equal to 30', ()=>{
        expect(10+20).toBe(30);
    });
});
