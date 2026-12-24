import { fieldNamed, lineId } from '../map/fields.js';
import { balance, MOST_CABLES } from './grid.js';
import { steps } from './steps.js';

/** What has been built so far, and what there is left to build with. Whatever is taken down comes back whole. */
export class Board {
  constructor() {
    this.step = 0;
    /** The cables of each line, by its id. @type {Map<string, number>} */
    this.lines = new Map();
    /** The fields plants stand on. @type {Set<string>} */
    this.plants = new Set();
  }

  /** The steps begun so far. */
  get begun() { return steps.slice(0, this.step + 1); }

  get isLastStep() { return this.step === steps.length - 1; }

  /** The ids of the fields that are open. */
  get fields() { return new Set(this.begun.flatMap(step => step.fields.map(name => fieldNamed(name).id))); }

  get mines() { return this.begun.map(({ mine }) => ({ ...mine, field: fieldNamed(mine.field).id })); }

  get cablesLeft() {
    return this.begun.reduce((sum, step) => sum + step.cables, 0) - [...this.lines.values()].reduce((sum, cables) => sum + cables, 0);
  }

  get plantsLeft() { return this.begun.reduce((sum, step) => sum + (step.plants ?? 0), 0) - this.plants.size; }

  /** The lines with their ends, in the order a balance counts them in. */
  get net() {
    return [...this.lines].map(([id, cables]) => {
      const [a, b] = id.split('|');
      return { id, a, b, cables };
    });
  }

  balance() { return balance({ lines: this.net, plants: [...this.plants], mines: this.mines }); }

  /**
   * Lays one more cable between two fields, or says what is in the way.
   * @param {string} a @param {string} b @returns {'laid' | 'no-cable' | 'full'}
   */
  lay(a, b) {
    const id = lineId(a, b);
    const cables = this.lines.get(id) ?? 0;
    if (cables === MOST_CABLES) return 'full';
    if (this.cablesLeft === 0) return 'no-cable';
    this.lines.set(id, cables + 1);
    return 'laid';
  }

  /** Takes one cable off a line. @param {string} id */
  take(id) {
    const cables = this.lines.get(id);
    if (!cables) throw new Error(`There is no line ${id} to take a cable off.`);
    if (cables === 1) this.lines.delete(id);
    else this.lines.set(id, cables - 1);
  }

  /**
   * Puts a plant on a field, or takes the one there back.
   * @param {string} field @returns {'put' | 'taken' | 'no-plant' | 'mine'}
   */
  togglePlant(field) {
    if (this.plants.delete(field)) return 'taken';
    if (this.mines.some(mine => mine.field === field)) return 'mine';
    if (this.plantsLeft === 0) return 'no-plant';
    this.plants.add(field);
    return 'put';
  }

  /** Begins the next step, and says whether a plant had to make way for its mine. */
  next() {
    if (this.isLastStep) throw new Error('There is no step after the last.');
    this.step++;
    return this.plants.delete(fieldNamed(steps[this.step].mine.field).id);
  }

  /** Takes everything down. */
  clear() {
    this.lines.clear();
    this.plants.clear();
  }
}
