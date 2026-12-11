import type { Prisma } from "@/generated/prisma/client";

// Exact email domain observed on automated QA accounts; do not exclude
// ordinary customers based on names, generic email providers or plan status.
export const customerIdentity = {
  NOT: { email: { endsWith: "@mailbox.bhivecode.com", mode: "insensitive" } },
  memberships: { none: { role: { key: "PLATFORM_ADMIN" } } },
} satisfies Prisma.UserWhereInput;

export const customerMembership = {
  organization: { isDemo: false },
  role: { key: { not: "PLATFORM_ADMIN" } },
} satisfies Prisma.OrganizationMembershipWhereInput;

export const customerUser = {
  ...customerIdentity,
  memberships: { ...customerIdentity.memberships, some: customerMembership },
} satisfies Prisma.UserWhereInput;

export const customerDirectoryScope = {
  ...customerMembership, user: customerIdentity,
} satisfies Prisma.OrganizationMembershipWhereInput;
