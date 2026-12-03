import {expect,it} from "vitest";
import {normalizeDatabaseTls} from "../../scripts/database-tls.mjs";
it("preserves hosted SSL verification explicitly",()=>{
 for(const mode of ["prefer","require","verify-ca","verify-full"]){
  const url=new URL(normalizeDatabaseTls("postgresql://user:pass@db.example.com/test?sslmode="+mode+"&channel_binding=require"));
  expect(url.searchParams.get("sslmode")).toBe("verify-full");
  expect(url.searchParams.get("channel_binding")).toBe("require");
  expect(url.hostname).toBe("db.example.com");
 }
 expect(new URL(normalizeDatabaseTls("postgresql://user:pass@db.example.com/test")).searchParams.get("sslmode")).toBe("verify-full");
});
it("preserves local and explicit libpq configurations",()=>{
 for(const url of ["postgresql://localhost/test?sslmode=disable","postgresql://127.0.0.1/test","postgresql://[::1]/test","postgresql://db.example.com/test?sslmode=require&uselibpqcompat=true"])expect(normalizeDatabaseTls(url)).toBe(url);
});
