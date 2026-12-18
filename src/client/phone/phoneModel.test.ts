import { describe, expect, it } from 'vitest';
import { applyStatus, initialPhoneModel } from './phoneModel';

describe('phone model', () => {
  it('starts connecting and follows the connection status', () => {
    expect(initialPhoneModel.status).toBe('connecting');
    expect(applyStatus(initialPhoneModel, 'connected').status).toBe('connected');
  });
});
