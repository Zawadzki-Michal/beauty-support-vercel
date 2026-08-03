import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ServiceWorkerRegistration from "./ServiceWorkerRegistration";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ServiceWorkerRegistration", () => {
  it("registers /sw.js when the browser supports service workers", () => {
    const register = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, serviceWorker: { register } });

    render(<ServiceWorkerRegistration />);

    expect(register).toHaveBeenCalledWith("/sw.js");
  });

  it("renders nothing and doesn't throw when service workers aren't supported", () => {
    const original = Object.getOwnPropertyDescriptor(window.navigator, "serviceWorker");
    // jsdom doesn't define navigator.serviceWorker at all, which already
    // covers the "not supported" branch — this just documents that intent.
    const { container } = render(<ServiceWorkerRegistration />);
    expect(container).toBeEmptyDOMElement();
    if (original) Object.defineProperty(window.navigator, "serviceWorker", original);
  });
});
