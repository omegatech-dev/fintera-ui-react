import { describe, expect, it } from "vitest";
import { stripManzana } from "./lotAddress";

describe("stripManzana", () => {
  it("removes manzana segments while keeping the rest of the address", () => {
    expect(stripManzana("Colonia, manzana 5, lote 2")).toBe(
      "Colonia, lote 2"
    );
    expect(stripManzana("Manzana 5, Lote 2")).toBe("Lote 2");
    expect(stripManzana("Lote 1 manzana A")).toBe("Lote 1");
    expect(stripManzana("Calle, MANZANA 7, lote 3")).toBe("Calle, lote 3");
    expect(stripManzana("Calle, manzana A manzana B, lote 3")).toBe(
      "Calle, lote 3"
    );
    expect(stripManzana("a,manzana 1,manzana 2,b")).toBe("a,b");
    expect(stripManzana("aMANZANA x,b")).toBe("a,b");
    expect(stripManzana("a manzana\t\n x , y")).toBe("a, y");
  });

  it("preserves addresses without a removable manzana segment", () => {
    expect(stripManzana("Calle Principal, Sector Norte")).toBe(
      "Calle Principal, Sector Norte"
    );
    expect(stripManzana("manzana5")).toBe("manzana5");
    expect(stripManzana("manzana")).toBe("manzana");
    expect(stripManzana("manzana , lote")).toBe("manzana , lote");
  });

  it("trims whitespace and repeated or edge commas like the previous formatter", () => {
    expect(stripManzana("  Lote 1  ")).toBe("Lote 1");
    expect(stripManzana("Lote , , 2")).toBe("Lote, 2");
    expect(stripManzana("a , , b")).toBe("a, b");
    expect(stripManzana("manzana   ")).toBe("");
    expect(stripManzana(", , , ")).toBe("");
    expect(stripManzana(null)).toBe("");
    expect(stripManzana(undefined)).toBe("");
  });
});
