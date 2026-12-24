// Which figure draws which of the elves' units. Their boats are missing here:
// they are ships like any other (ships.js, divers.js).

import { PuffballFigure, SlingerFigure, engineModel } from './elf-engines.js';
import { DandelionFigure, MothFigure, airModel } from './elf-unit-flyers.js';
import { ELF_FOLK, ElfFigure, elfModel } from './elf-units.js';

const MODELS = { catapult: engineModel, barrow: engineModel, flyer: airModel, scout: airModel };
export const ELF_FIGURES = { ...Object.fromEntries(ELF_FOLK.map((type) => [type, ElfFigure])), catapult: SlingerFigure, barrow: PuffballFigure, flyer: MothFigure, scout: DandelionFigure };

/** The model of a unit; its `height` and `radius` are in tiles. */
export const elfLook = (type, owner) => (MODELS[type] ?? elfModel)(type, owner);
