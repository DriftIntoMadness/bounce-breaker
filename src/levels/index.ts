import type { PictureDef } from './types';
import { picture0 } from './picture0';
import { picture1 } from './picture1';
import { flower } from './flower';
import { panda } from './panda';
import { car } from './car';
import { picture } from './picture';
import { snowglobe } from './snowglobe';
import { monitor } from './monitor';
import { strawberry } from './strawberry';
import { duck } from './duck';
import { dinosaur } from './dinosaur';
import { sunflower } from './sunflower';
import { burger } from './burger';
import { mouth } from './mouth';
import { skull } from './skull';
import { penguin } from './penguin';
import { guitar } from './guitar';

/**
 * Every level in play order: index = level number (level 0 = heart tutorial).
 * Picture ids are stored in saves and must never change; the order may,
 * which is why ids do not match level numbers. The potion (p2, picture2.ts)
 * is not in play for now; its file is kept.
 */
export const LEVELS: PictureDef[] = [
  picture0, picture1, flower, panda, car, picture, snowglobe, monitor, strawberry, duck, dinosaur, sunflower, burger, mouth, skull, penguin, guitar,
];
