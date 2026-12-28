import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import App from "./App";
import { STORAGE_PREFIX } from "./lib/storage";

describe("Pixel Brick Blaster app", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("opens on the menu with Play, How to play, the sound hint and the store link", () => {
    render(<App />);
    expect(screen.getByRole("heading", { name: "Pixel Brick Blaster" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^play$/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /how to play/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^mute$/i })).toBeTruthy();
    expect(screen.getByText(/sound is off/i)).toBeTruthy();
    expect(screen.getByRole("link", { name: /built for freegamestore/i })).toBeTruthy();
  });

  it("opens and closes the how-to-play rules from the menu", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /how to play/i }));
    expect(screen.getByText(/steer the paddle/i)).toBeTruthy();
    expect(screen.getByText(/every brick you hit without/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^close$/i }));
    expect(screen.queryByText(/steer the paddle/i)).toBeNull();
  });

  it("shows saved best stats on the menu", () => {
    localStorage.setItem(
      `${STORAGE_PREFIX}best`,
      JSON.stringify({ bestScore: 12480, bestLevel: 5, maxChain: 7, wins: 0 }),
    );
    render(<App />);
    expect(screen.getByText("12,480")).toBeTruthy();
    expect(screen.getByText("5/10")).toBeTruthy();
    expect(screen.getByText("×7")).toBeTruthy();
    expect(screen.queryByText(/all 10 walls blasted/i)).toBeNull();
  });

  it("celebrates full clears on the menu", () => {
    localStorage.setItem(
      `${STORAGE_PREFIX}best`,
      JSON.stringify({ bestScore: 9000, bestLevel: 10, maxChain: 8, wins: 2 }),
    );
    render(<App />);
    expect(screen.getByText(/all 10 walls blasted ×2/i)).toBeTruthy();
  });

  it("starts a run, pauses from the topbar, resumes and returns to the menu", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /^play$/i }));

    expect(screen.getByRole("group", { name: /pixel brick blaster playfield/i })).toBeTruthy();
    expect(screen.getByText("Score")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /^pause$/i }));
    expect(screen.getByText(/the bricks will wait/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: /^resume$/i })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /^resume$/i }));
    expect(screen.queryByText(/the bricks will wait/i)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /^pause$/i }));
    fireEvent.click(screen.getByRole("button", { name: /main menu/i }));
    expect(screen.getByRole("button", { name: /^play$/i })).toBeTruthy();
  });

  it("lets the player turn the chiptune sound on and off from the topbar", () => {
    render(<App />);
    expect(screen.getByRole("button", { name: /^mute$/i }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText(/sound is off/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /^mute$/i }));
    expect(screen.queryByText(/sound is off/i)).toBeNull();
    expect(screen.getByRole("button", { name: /^mute$/i }).getAttribute("aria-pressed")).toBe("false");

    // Put the shared sound store back to muted for the rest of the suite.
    fireEvent.click(screen.getByRole("button", { name: /^mute$/i }));
    expect(screen.getByRole("button", { name: /^mute$/i }).getAttribute("aria-pressed")).toBe("true");
  });

  it("shows the About panel with the pixel-art credits", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /about this game/i }));
    expect(screen.getByText(/pixel maps in JavaScript/i)).toBeTruthy();
  });
});
