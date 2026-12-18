import type { ConnectionStatus } from '../common/connection';

export interface PhoneModel {
  readonly status: ConnectionStatus;
}

export const initialPhoneModel: PhoneModel = { status: 'connecting' };

export function applyStatus(model: PhoneModel, status: ConnectionStatus): PhoneModel {
  return { ...model, status };
}
