/**
 * Player-facing text of the main menu, save slots, Skins screen and Gallery
 * (phase 4f, docs/specs/phase4f-menu.md). Kept apart from strings.ts so the
 * skins work can edit that file at the same time without conflicts.
 */
export const MENU_STR = {
  gameTitle: 'Bounce Breaker',
  play: 'Play',
  achievements: 'Achievements',
  skins: 'Skins',
  gallery: 'Gallery',
  dailyRewards: 'Daily rewards',
  settings: 'Settings',
  back: 'Back',
  /** Pause menu / summary / tree button that goes back to the main menu. */
  mainMenu: 'Menu',
  comingSoon: 'Coming soon!',
  achievementsSoon: 'Achievements are on the way. Keep breaking pictures!',
  dailySoon: 'Soon you will get a reward every day you come back to play.',
  // Play screen: save slots (§3)
  slotsTitle: 'Choose a save',
  slotName: (n: number): string => `Save ${n}`,
  slotEmpty: 'Empty',
  slotEmptyHint: 'Start a new game here.',
  continueGame: 'Continue',
  newGame: 'New game',
  deleteSlot: 'Delete',
  slotPoints: (points: string): string => `${points} skill points`,
  slotInRun: 'Run in progress',
  confirmDeleteSlot: (n: number): string => `Delete Save ${n}? All its progress is lost. This can't be undone.`,
  cancel: 'Cancel',
  // Skins screen (§4)
  skinsTitle: 'Skins',
  ballsUnlocked: (n: number, total: number): string => `${n} / ${total} balls unlocked`,
  locked: 'Locked',
  unlockAtLevel: (level: number): string => `Level ${level}`,
  skinsSoon: 'Skins for your balls are coming soon!',
  skinsTapHint: 'Tap a ball to see its skins.',
  // Gallery (§5)
  galleryTitle: 'Gallery',
  galleryCount: (n: number, total: number): string => `${n} / ${total} pictures`,
  galleryHint: "Beat a picture's Tier 3 to add it here.",
  galleryEmpty: 'No pictures yet.',
  close: 'Close',
} as const;
