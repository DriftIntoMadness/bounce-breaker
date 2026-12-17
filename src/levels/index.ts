import type { PictureDef } from './types';
import { picture0 } from './picture0';
import { picture1 } from './picture1';
import { picture2 } from './picture2';

/**
 * Every level in play order: index = level number (level 0 = tutorial).
 * Picture ids are stored in saves and must never change; the order may,
 * which is why ids do not match level numbers (p1, the gift, is level 2).
 */
export const LEVELS: PictureDef[] = [picture0, picture2, picture1];
