import "server-only";
import { prospectSchema, parseNpiProspects } from "@/lib/domain/npi-prospect";
import { consumeSharedRateLimit } from "@/lib/domain/rate-limit-store";
import { prisma } from "@/lib/db";

export async function lookupPublicOfficePhone(input: unknown, organizationId: string) {
  const parsed = prospectSchema.safeParse(input);
  if (!parsed.success) return null;
  if (!(await consumeSharedRateLimit(prisma, "office-enrichment:"+organizationId, 60, 3600000)).ok) return null;
  const p = parsed.data;
  const q = new URLSearchParams({version:"2.1",enumeration_type:"NPI-2",organization_name:p.name,city:p.city,state:p.state,postal_code:p.zip.slice(0,5),address_purpose:"LOCATION",limit:"30"});
  try {
    const response = await fetch("https://npiregistry.cms.hhs.gov/api/?"+q,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(6000)});
    if (!response.ok) return null;
    const matches = parseNpiProspects(await response.json(),p).filter(x=>x.match==="Name and address match");
    if(matches.length!==1) return null;
    const m=matches[0];
    if(!/^[+0-9().\s-]{7,40}$/.test(m.phone) || m.phone.replace(/\D/g,"").length<10) return null;
    return {phone:m.phone,npi:m.npi,source:"CMS NPI Registry"};
  } catch { return null; }
}
