import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import ThemeToggle from "./ThemeToggle";

const useTheme = vi.fn();

vi.mock("next-themes", () => ({
  useTheme: () => useTheme(),
}));

describe("ThemeToggle", () => {
  beforeEach(() => {
    useTheme.mockReset();
  });

  it("shows the moon icon and switches to dark theme on click when currently light", async () => {
    const setTheme = vi.fn();
    useTheme.mockReturnValue({ resolvedTheme: "light", setTheme });
    const user = userEvent.setup();

    render(<ThemeToggle />);

    const button = screen.getByRole("button");
    expect(button).toHaveTextContent("🌙");
    expect(button).toHaveAttribute("title", "Przełącz na ciemny motyw");

    await user.click(button);
    expect(setTheme).toHaveBeenCalledWith("dark");
  });

  it("shows the sun icon and switches to light theme on click when currently dark", async () => {
    const setTheme = vi.fn();
    useTheme.mockReturnValue({ resolvedTheme: "dark", setTheme });
    const user = userEvent.setup();

    render(<ThemeToggle />);

    const button = screen.getByRole("button");
    expect(button).toHaveTextContent("☀️");
    expect(button).toHaveAttribute("title", "Przełącz na jasny motyw");

    await user.click(button);
    expect(setTheme).toHaveBeenCalledWith("light");
  });
});
