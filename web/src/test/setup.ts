import "@testing-library/jest-dom/vitest";

// jsdom has no canvas implementation. The game's renderer already handles a
// null 2D context, so returning null keeps tests quiet and still exercises
// the React tree, input handling and engine wiring.
HTMLCanvasElement.prototype.getContext = (() => null) as unknown as typeof HTMLCanvasElement.prototype.getContext;
