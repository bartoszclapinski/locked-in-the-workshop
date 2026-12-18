import * as Phaser from 'phaser';
import { palette } from '../common/palette';
import type { LobbyView } from './lobbyView';
import { t } from './strings';

const FONT = 'system-ui, sans-serif';

/** How to join and who is already in. */
export class LobbyScene extends Phaser.Scene {
  private texts!: Phaser.GameObjects.Text;
  private drawn: LobbyView | null = null;

  constructor(private readonly currentView: () => LobbyView) {
    super('lobby');
  }

  create(): void {
    this.texts = this.add.text(72, 72, '', { fontFamily: FONT, fontSize: '32px', color: palette.cream.css });
  }

  override update(): void {
    const view = this.currentView();
    if (view === this.drawn) return;
    this.drawn = view;
    const { status, notice, address, codeLetters, counter, tiles } = view;
    const names = tiles.map((name) => name ?? t.emptyPlace);
    this.texts.setText([t.title, status, notice, address, codeLetters.join(''), counter, ...names]);
  }
}
