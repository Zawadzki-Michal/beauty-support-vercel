import { createRef, act } from "react";
import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import SignaturePad, { type SignaturePadHandle } from "./SignaturePad";

function makeFakeContext() {
  return {
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    scale: vi.fn(),
    fillStyle: "",
    lineWidth: 0,
    lineCap: "round",
    strokeStyle: "",
  };
}

describe("SignaturePad", () => {
  let fakeCtx: ReturnType<typeof makeFakeContext>;

  beforeEach(() => {
    fakeCtx = makeFakeContext();
    HTMLCanvasElement.prototype.getContext = vi.fn(() => fakeCtx) as unknown as typeof HTMLCanvasElement.prototype.getContext;
    // jsdom doesn't implement pointer capture or toDataURL on canvas.
    HTMLCanvasElement.prototype.setPointerCapture = vi.fn();
    HTMLCanvasElement.prototype.releasePointerCapture = vi.fn();
    HTMLCanvasElement.prototype.toDataURL = vi.fn(() => "data:image/png;base64,fake");
  });

  it("renders a canvas element", () => {
    const ref = createRef<SignaturePadHandle>();
    const { container } = render(<SignaturePad ref={ref} />);
    expect(container.querySelector("canvas")).toBeInTheDocument();
  });

  it("reports isEmpty() as true before any drawing", () => {
    const ref = createRef<SignaturePadHandle>();
    render(<SignaturePad ref={ref} />);
    expect(ref.current?.isEmpty()).toBe(true);
  });

  it("reports isEmpty() as false after a pointer drag and exposes toDataURL", () => {
    const ref = createRef<SignaturePadHandle>();
    const { container } = render(<SignaturePad ref={ref} />);
    const canvas = container.querySelector("canvas")!;

    fireEvent.pointerDown(canvas, { clientX: 10, clientY: 10, pointerId: 1 });
    fireEvent.pointerMove(canvas, { clientX: 20, clientY: 20, pointerId: 1 });
    fireEvent.pointerUp(canvas, { clientX: 20, clientY: 20, pointerId: 1 });

    expect(ref.current?.isEmpty()).toBe(false);
    expect(ref.current?.toDataURL()).toBe("data:image/png;base64,fake");
  });

  it("clear() resets the pad back to empty", () => {
    const ref = createRef<SignaturePadHandle>();
    const { container } = render(<SignaturePad ref={ref} />);
    const canvas = container.querySelector("canvas")!;

    fireEvent.pointerDown(canvas, { clientX: 10, clientY: 10, pointerId: 1 });
    fireEvent.pointerMove(canvas, { clientX: 20, clientY: 20, pointerId: 1 });
    expect(ref.current?.isEmpty()).toBe(false);

    act(() => {
      ref.current?.clear();
    });
    expect(ref.current?.isEmpty()).toBe(true);
  });

  it("does not draw when the pointer never went down (move without down is a no-op)", () => {
    const ref = createRef<SignaturePadHandle>();
    const { container } = render(<SignaturePad ref={ref} />);
    const canvas = container.querySelector("canvas")!;

    fireEvent.pointerMove(canvas, { clientX: 20, clientY: 20, pointerId: 1 });
    expect(ref.current?.isEmpty()).toBe(true);
  });
});
