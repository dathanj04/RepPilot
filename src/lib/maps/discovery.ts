/** Translate a specialty label into the provider's broader practice-name wording. */
export function discoveryQuery(query: string) {
  return query.trim().replace(/^pa?ediatricians?(?=$|\s+(?:near|in)\b)/i, "pediatrics");
}
export function discoveryKey(place: { name: string; street: string; zip: string }) {
  return [place.name, place.street, place.zip].map(s => s.trim().toLowerCase()).join("|");
}
export function suggestedSpecialty(query: string, name: string) {
  if (!/p[ae]?ediatr/i.test(query)) return "";
  if (/dent|smile/i.test(name)) return "Pediatric Dentistry";
  if (/therap/i.test(name)) return "Pediatric Therapy";
  return "Pediatrics";
}

/** Exact specialty labels only: do not rewrite named practices. Preserve geographic suffixes. */
const specialtyAliases = [
 ["family practice","family medicine","family physician","family physicians","family doctor","family doctors"],
 ["pcp","primary care","primary care physician","primary care physicians","primary care doctor"],
 ["pediatrics","pediatrician","pediatricians","paediatrician","paediatricians","children's clinic"],
 ["ob/gyn","obgyn","obstetrics","gynecology","obstetrics and gynecology"],
 ["psychiatrist","psychiatry","psychiatric clinic"],
 ["aba","applied behavior analysis","aba therapy","autism therapy"],
 ["neurologist","neurology","neurology clinic"],
 ["cardiologist","cardiology","cardiology clinic"],
 ["urgent care","walk-in clinic","immediate care"],
 ["internal medicine","internist","internal medicine clinic"],
 ["orthopedics","orthopedic surgery","orthopedic clinic","orthopedist"],
 ["speech therapy","speech-language pathology","speech language therapy"],
 ["occupational therapy","occupational therapist"],
 ["physical therapy","physiotherapy","physical therapist"],
 ["dermatologist","dermatology"],
 ["endocrinologist","endocrinology"],
 ["gastroenterologist","gastroenterology"],
 ["dentist","dentistry"],
];
export function discoveryQueries(query: string): string[] {
 const original = discoveryQuery(query);
 const match = original.match(/^(.+?)(\s+(?:near|in)\s+.+)?$/i);
 if (!match) return [original];
 const label = match[1].trim().toLowerCase().replace(/\s+/g," ");
 const suffix = match[2] ?? "";
 const group = specialtyAliases.find(g => g.includes(label));
 if (!group) {
   // Open-ended search: preserve the user's wording and try facility wording,
   // even for specialties that have never appeared in the alias list.
   const alternatives = [original];
   if (!/\b(clinic|center|centre|hospital|practice|office|group|associates|health|services|care)\b/i.test(label)) {
     alternatives.push(match[1].trim()+" clinic"+suffix, match[1].trim()+" specialist"+suffix);
   }
   return alternatives;
 }
 return [...new Map([original, ...group.map(term=>term+suffix)].map(term=>[term.toLowerCase(),term])).values()].slice(0,4);
}
