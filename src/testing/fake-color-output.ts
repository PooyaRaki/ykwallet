import { FakeOutput } from '#src/testing/fake-output.ts';

/** A text sink that records what was written and says it shows colour, like a colour terminal. */
export class FakeColorOutput extends FakeOutput {
  /** What {@link FakeColorOutput.hasColors} answers. */
  readonly colors: boolean = true;

  /**
   * Says the sink shows colour.
   *
   * @returns {boolean} Always `true`.
   */
  hasColors(): boolean {
    return this.colors;
  }
}
