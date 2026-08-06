import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import NavBar from "./NavBar";

vi.mock("next/navigation", () => ({
  usePathname: () => "/calendar",
}));

describe("NavBar", () => {
  it("renders a link for every ready tab", () => {
    render(<NavBar />);
    expect(screen.getByRole("link", { name: /Dziś/ })).toHaveAttribute("href", "/today");
    expect(screen.getByRole("link", { name: /Klientki/ })).toHaveAttribute("href", "/clients");
    expect(screen.getByRole("link", { name: /Kalendarz/ })).toHaveAttribute("href", "/calendar");
    expect(screen.getByRole("link", { name: /Dochody/ })).toHaveAttribute("href", "/income");
    expect(screen.getByRole("link", { name: /Czat/ })).toHaveAttribute("href", "/chat");
  });

  it("marks the tab matching the current pathname as active", () => {
    render(<NavBar />);
    expect(screen.getByRole("link", { name: /Kalendarz/ })).toHaveClass("text-gold-500");
    expect(screen.getByRole("link", { name: /Klientki/ })).not.toHaveClass("text-gold-500");
  });
});
