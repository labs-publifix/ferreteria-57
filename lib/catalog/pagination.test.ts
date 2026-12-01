import { describe, expect, it } from "vitest";
import { DEFAULT_PAGE_SIZE, isPageSize, pageWindow } from "./pagination";

describe("pageWindow", () => {
  it("muestra todas las páginas cuando son pocas", () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("al inicio: primeras páginas, hueco y la última", () => {
    expect(pageWindow(1, 12)).toEqual([1, 2, 3, 4, null, 12]);
    expect(pageWindow(3, 12)).toEqual([1, 2, 3, 4, null, 12]);
  });

  it("en medio: primera, vecinas de la actual y última", () => {
    expect(pageWindow(6, 12)).toEqual([1, null, 5, 6, 7, null, 12]);
  });

  it("al final: primera, hueco y últimas páginas", () => {
    expect(pageWindow(12, 12)).toEqual([1, null, 9, 10, 11, 12]);
    expect(pageWindow(10, 12)).toEqual([1, null, 9, 10, 11, 12]);
  });
});

describe("isPageSize", () => {
  it("solo acepta los tamaños ofrecidos", () => {
    expect(isPageSize(DEFAULT_PAGE_SIZE)).toBe(true);
    expect(isPageSize(48)).toBe(true);
    expect(isPageSize(96)).toBe(true);
    expect(isPageSize(10)).toBe(false);
    expect(isPageSize(Number.NaN)).toBe(false);
  });
});
