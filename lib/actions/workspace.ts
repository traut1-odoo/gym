"use server";

import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { slugify } from "@/lib/utils";
import { hashPassword } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const createWorkspaceSchema = z.object({
  name: z.string().min(2).max(100),
  timezone: z.string().default("America/New_York"),
  currency: z.string().default("usd"),
  address: z.string().optional(),
  phone: z.string().optional(),
  website: z.string().optional(),
});

export async function createWorkspace(formData: FormData) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new Error("Not authenticated");

  const data = createWorkspaceSchema.parse({
    name: formData.get("name"),
    timezone: formData.get("timezone") || "America/New_York",
    currency: formData.get("currency") || "usd",
    address: formData.get("address"),
    phone: formData.get("phone"),
    website: formData.get("website"),
  });

  // Generate unique slug
  let slug = slugify(data.name);
  const existing = await prisma.workspace.findUnique({ where: { slug } });
  if (existing) {
    slug = `${slug}-${Date.now()}`;
  }

  const workspace = await prisma.workspace.create({
    data: {
      ...data,
      slug,
      memberships: {
        create: {
          userId: session.user.id,
          role: "OWNER",
        },
      },
    },
  });

  revalidatePath("/");
  return { workspace };
}

export async function updateWorkspace(
  workspaceId: string,
  data: Partial<{
    name: string;
    timezone: string;
    currency: string;
    address: string;
    phone: string;
    website: string;
  }>
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new Error("Not authenticated");

  // Verify user is admin/owner
  const membership = await prisma.workspaceMembership.findFirst({
    where: {
      workspaceId,
      userId: session.user.id,
      role: { in: ["OWNER", "ADMIN"] },
    },
  });

  if (!membership) throw new Error("Unauthorized");

  const workspace = await prisma.workspace.update({
    where: { id: workspaceId },
    data,
  });

  revalidatePath("/settings");
  return { workspace };
}

export async function updateStripeSettings(
  workspaceId: string,
  apiKey: string
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new Error("Not authenticated");

  const membership = await prisma.workspaceMembership.findFirst({
    where: {
      workspaceId,
      userId: session.user.id,
      role: { in: ["OWNER", "ADMIN"] },
    },
  });

  if (!membership) throw new Error("Unauthorized");

  // Validate the API key works
  try {
    const { getWorkspaceStripe } = await import("@/lib/stripe");
    const stripe = getWorkspaceStripe(apiKey);
    await stripe.balance.retrieve();
  } catch {
    throw new Error("Invalid Stripe API key");
  }

  await prisma.workspace.update({
    where: { id: workspaceId },
    data: {
      stripeApiKey: apiKey,
      stripeConnected: true,
    },
  });

  revalidatePath("/integrations");
  return { success: true };
}

export async function toggleIntegration(
  workspaceId: string,
  integration: "booking" | "reviews" | "instagram",
  enabled: boolean
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new Error("Not authenticated");

  const membership = await prisma.workspaceMembership.findFirst({
    where: {
      workspaceId,
      userId: session.user.id,
      role: { in: ["OWNER", "ADMIN"] },
    },
  });

  if (!membership) throw new Error("Unauthorized");

  const fieldMap = {
    booking: "bookingConnected",
    reviews: "reviewsConnected",
    instagram: "instagramConnected",
  };

  await prisma.workspace.update({
    where: { id: workspaceId },
    data: { [fieldMap[integration]]: enabled },
  });

  revalidatePath("/integrations");
  return { success: true };
}

// ─── Odoo ────────────────────────────────────────────────────────────────────

const odooConnectSchema = z.object({
  url: z.string().url("Must be a valid URL (include https://)"),
  database: z.string().min(1, "Database name is required"),
  username: z.string().min(1, "Username is required"),
  apiKey: z.string().min(1, "API key is required"),
});

export async function connectOdoo(workspaceId: string, formData: FormData) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new Error("Not authenticated");

  const membership = await prisma.workspaceMembership.findFirst({
    where: {
      workspaceId,
      userId: session.user.id,
      role: { in: ["OWNER", "ADMIN"] },
    },
  });
  if (!membership) throw new Error("Unauthorized");

  const data = odooConnectSchema.parse({
    url: formData.get("url"),
    database: formData.get("database"),
    username: formData.get("username"),
    apiKey: formData.get("apiKey"),
  });

  // Test the connection before saving
  try {
    const { OdooClient } = await import("@/lib/odoo/client");
    const client = new OdooClient(data);
    await client.authenticate();
  } catch (err) {
    throw new Error(
      `Odoo connection failed: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  await prisma.workspace.update({
    where: { id: workspaceId },
    data: {
      odooUrl: data.url,
      odooDatabase: data.database,
      odooUsername: data.username,
      odooApiKey: data.apiKey,
      odooConnected: true,
    },
  });

  revalidatePath("/integrations");
  return { success: true };
}

export async function disconnectOdoo(workspaceId: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new Error("Not authenticated");

  const membership = await prisma.workspaceMembership.findFirst({
    where: {
      workspaceId,
      userId: session.user.id,
      role: { in: ["OWNER", "ADMIN"] },
    },
  });
  if (!membership) throw new Error("Unauthorized");

  await prisma.workspace.update({
    where: { id: workspaceId },
    data: {
      odooUrl: null,
      odooDatabase: null,
      odooUsername: null,
      odooApiKey: null,
      odooConnected: false,
    },
  });

  revalidatePath("/integrations");
  return { success: true };
}

// ─── User registration ────────────────────────────────────────────────────────

const registerSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8),
});

export async function registerUser(formData: FormData) {
  const data = registerSchema.parse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });

  const existing = await prisma.user.findUnique({
    where: { email: data.email.toLowerCase() },
  });

  if (existing) {
    throw new Error("Email already registered");
  }

  const hashedPassword = await hashPassword(data.password);

  const user = await prisma.user.create({
    data: {
      name: data.name,
      email: data.email.toLowerCase(),
      hashedPassword,
    },
  });

  return { userId: user.id };
}
