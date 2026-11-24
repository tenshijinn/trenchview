import { expect, test } from "vitest";
import { buildRatio } from "@/lib/market";
const H=3600e3;
test("clips to overlap and matches inverted count", () => {
  const a={prices:Array.from({length:100},(_,i)=>[i*H,10+i] as [number,number]),volumes:[]};
  const b={prices:Array.from({length:5},(_,i)=>[(95+i)*H,2] as [number,number]),volumes:[]};
  const ab=buildRatio(a,b,3600), ba=buildRatio(b,a,3600);
  expect(ab.length).toBe(5); expect(ba.length).toBe(5);
  expect(ab[0]!.time).toBe(95*3600); expect(ab[0]!.close).toBe(105/2);
});
