// Connects Claude's computer use tool to a Kernel browser.
// Claude asks for an action by name. Each method below carries one out with one of Kernel's computer controls.
import type Kernel from '@onkernel/sdk';
import {
  BetaAbstractComputerToolset20260801,
  ToolError,
  type BetaComputerToolsetOptions,
  type BetaScreenshotResult,
  type BetaToolsetCallContext as Ctx,
} from '@anthropic-ai/sdk/helpers/beta/toolsets';
import type {
  BetaComputerKeyInput,
  BetaComputerLeftClickDragInput,
  BetaComputerLeftClickInput,
  BetaComputerMouseMoveInput,
  BetaComputerScrollInput,
  BetaComputerTypeInput,
  BetaComputerWaitInput,
  BetaComputerZoomInput,
} from '@anthropic-ai/sdk/resources/beta';

// Claude's coordinates are pixels in the screenshot. The screenshot is the size of the screen, so nothing needs scaling.
export const SCREEN = { width: 1280, height: 800 };

export class KernelComputer extends BetaAbstractComputerToolset20260801 {
  constructor(
    private kernel: Kernel,
    private sessionId: string,
    private secrets: Record<string, string>, // placeholder -> the real text to type in its place
    options: BetaComputerToolsetOptions,
  ) {
    super(options);
  }

  protected override async screenshot(): Promise<BetaScreenshotResult> {
    await sleep(500); // give the page a moment to react to the last action
    return this.capture();
  }

  protected override async zoom(_: Ctx, { region }: BetaComputerZoomInput): Promise<BetaScreenshotResult> {
    const [x0, y0] = onScreen(region.slice(0, 2));
    const [x1, y1] = [region[2], region[3]];
    if (!(x1 > x0 && y1 > y0 && x1 <= SCREEN.width && y1 <= SCREEN.height)) throw new ToolError('That region is not on the screen.');
    return this.capture({ region: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } });
  }

  protected override async left_click(_: Ctx, input: BetaComputerLeftClickInput) {
    const [x, y] = await this.point(input.coordinate);
    await this.controls.clickMouse(this.sessionId, { x, y, hold_keys: keys(input.text) });
  }

  protected override async mouse_move(_: Ctx, input: BetaComputerMouseMoveInput) {
    const [x, y] = onScreen(input.coordinate);
    await this.controls.moveMouse(this.sessionId, { x, y });
  }

  protected override async left_click_drag(_: Ctx, input: BetaComputerLeftClickDragInput) {
    const path = [onScreen(input.start_coordinate), onScreen(input.coordinate)];
    await this.controls.dragMouse(this.sessionId, { path, hold_keys: keys(input.text) });
  }

  protected override async scroll(_: Ctx, input: BetaComputerScrollInput) {
    const [x, y] = await this.point(input.coordinate);
    const amount = Math.min(input.scroll_amount, 20) * (['up', 'left'].includes(input.scroll_direction) ? -1 : 1);
    const sideways = ['left', 'right'].includes(input.scroll_direction);
    await this.controls.scroll(this.sessionId, { x, y, ...(sideways ? { delta_x: amount } : { delta_y: amount }) });
  }

  // Spelled type_ because the SDK already uses `type` for something else.
  protected override async type_(_: Ctx, { text }: BetaComputerTypeInput) {
    await this.controls.typeText(this.sessionId, { text: this.secrets[text] ?? text });
  }

  protected override async key(_: Ctx, input: BetaComputerKeyInput) {
    const times = Math.min(input.repeat ?? 1, 50);
    await this.controls.pressKey(this.sessionId, { keys: Array<string>(times).fill(input.text) });
  }

  protected override async wait(_: Ctx, { duration }: BetaComputerWaitInput) {
    await sleep(Math.min(duration, 10) * 1000);
  }

  private get controls() {
    return this.kernel.browsers.computer;
  }

  private async capture(options?: { region: { x: number; y: number; width: number; height: number } }): Promise<BetaScreenshotResult> {
    const png = await this.controls.captureScreenshot(this.sessionId, options);
    return { data: Buffer.from(await png.arrayBuffer()).toString('base64'), mediaType: 'image/png' };
  }

  // Claude can leave the coordinate out, which means "where the mouse is now".
  private async point(coordinate?: number[] | null): Promise<[number, number]> {
    if (coordinate) return onScreen(coordinate);
    const { x, y } = await this.controls.getMousePosition(this.sessionId);
    return [x, y];
  }
}

function onScreen(coordinate: number[]): [number, number] {
  const [x, y] = coordinate;
  if (!(x >= 0 && x < SCREEN.width && y >= 0 && y < SCREEN.height)) {
    throw new ToolError(`[${x}, ${y}] is outside the ${SCREEN.width}x${SCREEN.height} screen.`);
  }
  return [x, y];
}

function keys(combination?: string | null): string[] | undefined {
  return combination ? combination.split('+') : undefined;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
