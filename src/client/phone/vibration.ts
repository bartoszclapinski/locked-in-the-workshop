import type { PhoneView } from '../../shared/game/phoneView';
import type { PhoneModel } from './phoneModel';

/** Short enough to feel and not to startle. */
export const VIBRATION_MS = 50;
/** At most one vibration in this time. */
export const VIBRATION_GAP_MS = 300;

/**
 * Something only for this player has just appeared: a new message (another `toast.number`), a close-up that opens or is
 * replaced (another `look` or `title`), an item with a label in empty hands. Never for the first view after joining or a
 * reload, and never off the pad.
 */
export function isPrivateNews(before: PhoneModel, after: PhoneModel): boolean {
  const [was, now] = [before.view, after.view];
  if (was === null || before.joining || now === null || now.screen !== 'pad') return false;
  return isNewMessage(was, now) || isNewCloseUp(was, now) || isNewLabel(was, now);
}

function isNewMessage(was: PhoneView, now: PhoneView): boolean {
  return now.toast !== null && now.toast.number !== was.toast?.number;
}

/** The view has no id of the object, so another look or title stands for another close-up. */
function isNewCloseUp(was: PhoneView, now: PhoneView): boolean {
  if (now.closeUp === null) return false;
  if (was.closeUp === null) return true;
  return (
    now.closeUp.look !== was.closeUp.look ||
    JSON.stringify(now.closeUp.title) !== JSON.stringify(was.closeUp.title)
  );
}

function isNewLabel(was: PhoneView, now: PhoneView): boolean {
  return was.carrying === null && now.carrying !== null && now.carrying.label !== null;
}
